//! The fetch handler: sign-in, the session, the shells and the BFF. Every
//! decision is in the native modules (and `mukoko-home-core`); this file is
//! the I/O around them.

use crate::auth::{self, Authenticated};
use crate::config::Config;
use crate::pages;
use crate::session::{self, Sealer, Session};
use futures_util::future::{Either, select};
use mukoko_home_core::bff::{self, Outcome, Target, Upstream};
use mukoko_home_core::{Route, route};
use mukoko_shell::{Vars, fill};
use serde_json::Value;
use std::pin::pin;
use std::time::Duration;
use worker::wasm_bindgen::JsValue;
use worker::*;

fn var(env: &Env, name: &str) -> Option<String> {
    env.var(name)
        .ok()
        .map(|v| v.to_string())
        .filter(|v| !v.trim().is_empty())
}

fn secret(env: &Env, name: &str) -> Option<String> {
    env.secret(name)
        .ok()
        .map(|v| v.to_string())
        .filter(|v| !v.trim().is_empty())
}

fn config(env: &Env) -> Config {
    let mut c =
        Config::new(&var(env, "APP_URL").unwrap_or_else(|| "https://home.mukoko.com".into()));
    if let Some(v) = var(env, "WORKOS_API_URL") {
        c.workos_api_url = v.trim_end_matches('/').to_string();
    }
    if let Some(v) = var(env, "WORKOS_CLIENT_ID") {
        c.workos_client_id = v;
    }
    if let Some(v) = var(env, "NYUCHI_API_URL") {
        c.nyuchi_api_url = v.trim_end_matches('/').to_string();
    }
    if let Some(v) = var(env, "IDENTITY_URL") {
        c.identity_url = v.trim_end_matches('/').to_string();
    }
    c.with_wall_refresh(var(env, "WALL_REFRESH_SECONDS").as_deref())
}

fn now() -> u64 {
    Date::now().as_millis() / 1000
}

fn random<const N: usize>() -> Result<[u8; N]> {
    let mut b = [0u8; N];
    getrandom::getrandom(&mut b).map_err(|e| Error::RustError(e.to_string()))?;
    Ok(b)
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

/// Decision H1: one bundled island script, served from this origin. No
/// inline script and no `unsafe-eval`; `connect-src 'self'` keeps the
/// script's only network access the BFF.
fn csp(cfg: &Config) -> String {
    // form-action covers the redirect after the sign-out form, to WorkOS.
    format!(
        "default-src 'self'; img-src 'self' https: data:; style-src 'self'; font-src 'self'; \
         script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; \
         form-action 'self' {}; frame-ancestors 'none'; upgrade-insecure-requests",
        cfg.workos_api_url
    )
}

fn secure(mut r: Response) -> Response {
    let h = r.headers_mut();
    let _ = h.set("x-content-type-options", "nosniff");
    let _ = h.set("referrer-policy", "strict-origin-when-cross-origin");
    // Wall mode keeps the screen on (the Screen Wake Lock API).
    let _ = h.set(
        "permissions-policy",
        "camera=(), microphone=(), geolocation=(), interest-cohort=(), screen-wake-lock=(self)",
    );
    let _ = h.set(
        "strict-transport-security",
        "max-age=31536000; includeSubDomains",
    );
    r
}

fn redirect(to: &str, status: u16, cookies: &[String]) -> Result<Response> {
    let h = Headers::new();
    h.set("location", to)?;
    h.set("cache-control", "no-store")?;
    for c in cookies {
        h.append("set-cookie", c)?;
    }
    Ok(secure(
        Response::empty()?.with_status(status).with_headers(h),
    ))
}

fn text(body: &str, status: u16) -> Result<Response> {
    let mut r = Response::ok(body)?.with_status(status);
    r.headers_mut().set("cache-control", "no-store")?;
    Ok(secure(r))
}

fn json(body: &Value, status: u16, cookies: &[String]) -> Result<Response> {
    let mut r = Response::from_json(body)?.with_status(status);
    let h = r.headers_mut();
    h.set("cache-control", "private, no-store")?;
    for c in cookies {
        h.append("set-cookie", c)?;
    }
    Ok(secure(r))
}

async fn asset_text(env: &Env, origin: &str, path: &str) -> Result<String> {
    let mut r = env
        .assets("ASSETS")?
        .fetch(format!("{origin}{path}"), None)
        .await?;
    if r.status_code() != 200 {
        return Err(Error::RustError(format!(
            "{path} is missing from the build ({}): run the Astro build",
            r.status_code()
        )));
    }
    r.text().await
}

async fn page(
    env: &Env,
    cfg: &Config,
    origin: &str,
    shell: &str,
    vars: &Vars,
    cookies: &[String],
) -> Result<Response> {
    let body = fill(&asset_text(env, origin, shell).await?, vars);
    let mut r = Response::from_html(body)?;
    let h = r.headers_mut();
    h.set("content-security-policy", &csp(cfg))?;
    // Pages carry the signed-in state, so no shared cache keeps them.
    h.set("cache-control", "private, no-store")?;
    for c in cookies {
        h.append("set-cookie", c)?;
    }
    Ok(secure(r))
}

/// `POST /user_management/authenticate` on WorkOS.
async fn workos_authenticate(cfg: &Config, body: serde_json::Value) -> Result<Authenticated> {
    let h = Headers::new();
    h.set("content-type", "application/json")?;
    h.set("accept", "application/json")?;
    let mut init = RequestInit::new();
    init.with_method(Method::Post)
        .with_headers(h)
        .with_body(Some(JsValue::from_str(&body.to_string())));
    let req = Request::new_with_init(
        &format!("{}/user_management/authenticate", cfg.workos_api_url),
        &init,
    )?;
    let mut resp = Fetch::Request(req).send().await?;
    match resp.status_code() {
        200..=299 => resp.json::<Authenticated>().await,
        s => Err(Error::RustError(format!("WorkOS authenticate: HTTP {s}"))),
    }
}

fn session_from(a: &Authenticated, previous: Option<&Session>) -> Option<Session> {
    let claims = auth::read_claims(&a.access_token)?;
    let (uid, email, name) = match (&a.user, previous) {
        (Some(u), _) => (
            u.id.clone(),
            u.email.clone(),
            u.first_name.clone().unwrap_or_default(),
        ),
        (None, Some(p)) => (p.uid.clone(), p.email.clone(), p.name.clone()),
        (None, None) => return None,
    };
    Some(Session {
        uid,
        email,
        name,
        access_token: a.access_token.clone(),
        refresh_token: a.refresh_token.clone(),
        access_exp: claims.exp,
        exp: now() + session::MAX_AGE,
    })
}

/// The request's session, refreshed with WorkOS when its access token has
/// expired (which also confirms the WorkOS session is still alive). Returns
/// the session and any cookie to set.
async fn current_session(
    req: &Request,
    cfg: &Config,
    sealer: Option<&Sealer>,
    client_secret: Option<&str>,
) -> Result<(Option<Session>, Vec<String>)> {
    let Some(sealer) = sealer else {
        return Ok((None, vec![]));
    };
    let header = req.headers().get("cookie")?.unwrap_or_default();
    let Some(raw) = session::read_cookie(&header, session::COOKIE) else {
        return Ok((None, vec![]));
    };
    let Some(s) = sealer.open(raw, now()) else {
        return Ok((None, vec![session::clear_cookie(session::COOKIE)]));
    };
    if !s.access_expired(now()) {
        return Ok((Some(s), vec![]));
    }
    let Some(secret) = client_secret else {
        return Ok((None, vec![]));
    };
    let body = auth::refresh_body(&cfg.workos_client_id, secret, &s.refresh_token);
    match workos_authenticate(cfg, body).await {
        Ok(a) => match session_from(&a, Some(&s)) {
            Some(fresh) => {
                let cookie = session::set_cookie(
                    session::COOKIE,
                    &sealer.seal(&fresh, random()?),
                    session::MAX_AGE,
                );
                Ok((Some(fresh), vec![cookie]))
            }
            None => Ok((None, vec![session::clear_cookie(session::COOKIE)])),
        },
        Err(e) => {
            console_log!("session refresh refused: {e}");
            Ok((None, vec![session::clear_cookie(session::COOKIE)]))
        }
    }
}

// ── The backends ────────────────────────────────────────────────────────

/// One call to a backend Worker through its service binding, with the
/// BFF's timeout. Never an error: a failure is an [`Outcome`].
async fn call_binding(env: &Env, u: Upstream) -> Outcome {
    let Ok(svc) = env.service(u.target.binding()) else {
        console_log!("binding {} is missing", u.target.binding());
        return Outcome::Unreachable;
    };
    let attempt = async {
        let h = Headers::new();
        h.set("accept", "application/json")?;
        let mut init = RequestInit::new();
        init.with_method(Method::Get).with_headers(h);
        let req = Request::new_with_init(&u.url(), &init)?;
        let mut resp = svc.fetch_request(req).await?;
        let status = resp.status_code();
        let body = resp.json::<Value>().await.ok();
        Ok::<_, Error>(Outcome::Answered { status, body })
    };
    let timeout = Delay::from(Duration::from_millis(bff::UPSTREAM_TIMEOUT_MS));
    match select(pin!(attempt), pin!(timeout)).await {
        Either::Left((Ok(o), _)) => o,
        Either::Left((Err(e), _)) => {
            // The path only: never a token or a query a person typed.
            let path = u.path.split('?').next().unwrap_or("");
            console_log!("{} {path}: {e}", u.target.service());
            Outcome::Unreachable
        }
        Either::Right(_) => Outcome::TimedOut,
    }
}

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    let cfg = config(&env);
    let url = req.url()?;
    let origin = url.origin().ascii_serialization();
    let client_secret = secret(&env, "WORKOS_API_KEY");
    let sealer = secret(&env, "SESSION_SECRET").and_then(|s| Sealer::new(&s));
    let auth_ready = cfg.auth_configured() && client_secret.is_some() && sealer.is_some();
    let api_key = secret(&env, "NYUCHI_API_CLIENT_ID").is_some()
        && secret(&env, "NYUCHI_API_CLIENT_SECRET").is_some();

    let r = route(url.path(), url.query().unwrap_or(""));
    let method = req.method();
    if !matches!(r, Route::SignOut) && !matches!(method, Method::Get | Method::Head) {
        return text("Method not allowed", 405);
    }

    match r {
        Route::Health => {
            let bound = |t: Target| {
                if env.service(t.binding()).is_ok() {
                    "bound"
                } else {
                    "missing"
                }
            };
            json(
                &serde_json::json!({
                    "status": "ok",
                    "service": "mukoko-home",
                    "version": env!("CARGO_PKG_VERSION"),
                    "auth": if auth_ready { "configured" } else { "not configured" },
                    "api": if api_key { "configured" } else { "not configured" },
                    "bindings": { "WEATHER_API": bound(Target::WeatherApi) },
                }),
                200,
                &[],
            )
        }

        Route::SignIn { return_to } => {
            if !auth_ready {
                return text("Sign-in is not set up yet. Please try again later.", 503);
            }
            let state = hex(&random::<16>()?);
            let back = auth::safe_return_to(return_to.as_deref());
            let to = auth::authorize_url(
                &cfg.workos_api_url,
                &cfg.workos_client_id,
                &cfg.redirect_uri(),
                &state,
            );
            redirect(
                &to,
                302,
                &[session::set_cookie(
                    auth::STATE_COOKIE,
                    &auth::state_cookie_value(&state, &back),
                    auth::STATE_MAX_AGE.into(),
                )],
            )
        }

        Route::Callback => {
            let (Some(secret), Some(sealer)) = (client_secret.as_deref(), sealer.as_ref()) else {
                return text("Sign-in is not set up yet. Please try again later.", 503);
            };
            let q = |k: &str| {
                url.query_pairs()
                    .find(|(key, _)| key == k)
                    .map(|(_, v)| v.into_owned())
            };
            let clear_state = session::clear_cookie(auth::STATE_COOKIE);
            let header = req.headers().get("cookie")?.unwrap_or_default();
            let Some(back) = auth::check_state(
                session::read_cookie(&header, auth::STATE_COOKIE),
                q("state").as_deref(),
            ) else {
                // A stale or forged callback: start again.
                return redirect("/sign-in", 303, &[clear_state]);
            };
            let Some(code) = q("code").filter(|c| !c.is_empty() && c.len() <= 512) else {
                // Cancelled at AuthKit (`error=...`): back where they were.
                return redirect(&back, 303, &[clear_state]);
            };
            let body = auth::code_body(&cfg.workos_client_id, secret, &code);
            let session = match workos_authenticate(&cfg, body).await {
                Ok(a) => session_from(&a, None),
                Err(e) => {
                    console_error!("sign-in code exchange failed: {e}");
                    None
                }
            };
            let Some(s) = session else {
                return text("We couldn't sign you in. Please try again.", 502);
            };
            let cookie = session::set_cookie(
                session::COOKIE,
                &sealer.seal(&s, random()?),
                session::MAX_AGE,
            );
            redirect(&back, 303, &[clear_state, cookie])
        }

        Route::SignOut => {
            if method != Method::Post {
                return text("Method not allowed", 405);
            }
            // Only this app's own form may sign someone out.
            let from = req.headers().get("origin")?.unwrap_or_default();
            if from != cfg.app_url && from != origin {
                return text("Forbidden", 403);
            }
            let clear = session::clear_cookie(session::COOKIE);
            let header = req.headers().get("cookie")?.unwrap_or_default();
            let sid = sealer
                .as_ref()
                .and_then(|s| s.open(session::read_cookie(&header, session::COOKIE)?, now()))
                .and_then(|s| auth::read_claims(&s.access_token))
                .and_then(|c| c.sid);
            match sid {
                Some(sid) => redirect(
                    &auth::logout_url(&cfg.workos_api_url, &sid, &format!("{}/", cfg.app_url)),
                    303,
                    &[clear],
                ),
                None => redirect("/", 303, &[clear]),
            }
        }

        Route::Home | Route::Wall => {
            let (s, cookies) =
                current_session(&req, &cfg, sealer.as_ref(), client_secret.as_deref()).await?;
            let (shell, vars) = match r {
                Route::Home => (pages::HOME, pages::home(&cfg, s.as_ref())),
                _ => (pages::WALL, pages::wall(&cfg, s.as_ref())),
            };
            page(&env, &cfg, &origin, shell, &vars, &cookies).await
        }

        Route::Api(b) => {
            let (code, body) = bff::run(b, |u| call_binding(&env, u)).await;
            json(&body, code, &[])
        }

        Route::ApiNotFound => json(&serde_json::json!({ "detail": "Not found" }), 404, &[]),

        Route::Hidden => {
            let body = asset_text(&env, &origin, "/404.html").await?;
            let mut resp = Response::from_html(body)?.with_status(404);
            resp.headers_mut()
                .set("content-security-policy", &csp(&cfg))?;
            Ok(secure(resp))
        }

        Route::Asset => {
            let mut resp = env.assets("ASSETS")?.fetch_request(req).await?;
            // Asset responses have immutable headers; copy them.
            let status = resp.status_code();
            let headers = Headers::new();
            for (k, v) in resp.headers().entries() {
                headers.set(&k, &v)?;
            }
            let ct = headers.get("content-type")?.unwrap_or_default();
            if ct.starts_with("text/html") {
                headers.set("content-security-policy", &csp(&cfg))?;
            }
            let body = resp.stream().ok();
            let out = match body {
                Some(b) => Response::from_stream(b)?,
                None => Response::empty()?,
            };
            Ok(secure(out.with_status(status).with_headers(headers)))
        }
    }
}
