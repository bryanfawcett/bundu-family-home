//! The fetch handler: sign-in, the session, the shells and the BFF. Every
//! decision is in the native modules (and `mukoko-home-core`); this file is
//! the I/O around them.

use crate::auth::{self, Authenticated};
use crate::config::Config;
use crate::nyuchi::{self, ExchangeError, PersonToken};
use crate::pages;
use crate::secrets::{self, ApiKey, Secrets};
use crate::session::{self, Sealer, Session};
use futures_util::future::{Either, join_all, select};
use mukoko_home_core::bff::{self, Bff, Ctx, Outcome, Reply, Target, Upstream};
use mukoko_home_core::location;
use mukoko_home_core::time::{self as clock, Zone};
use mukoko_home_core::{Route, SecretUse, route};
use mukoko_shell::{Vars, fill};
use serde_json::Value;
use sha2::{Digest, Sha256};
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

/// The secrets this route reads, from the Secrets Store bindings (never
/// per-Worker secrets). A binding that is missing, or a secret the store
/// does not have, reads as absent.
async fn load_secrets(env: &Env, wanted: &[secrets::Binding]) -> Secrets {
    let reads = wanted.iter().map(|b| async move {
        let store = env.secret_store(b.binding).ok()?;
        match store.get().await {
            Ok(v) => v,
            Err(_) => {
                // The name only, never a value.
                console_log!("secret {} is not in the store", b.secret_name);
                None
            }
        }
    });
    let values = join_all(reads).await;
    Secrets::from_lookup(|b| {
        wanted
            .iter()
            .zip(&values)
            .find(|(w, _)| w.binding == b.binding)
            .and_then(|(_, v)| v.clone())
    })
}

/// The request's time zone, from `request.cf.timezone`, with its offsets
/// from the runtime's `Intl` (summer time included). `None` when the
/// request carries no zone or the runtime does not know it. The same as
/// super-app-web's.
struct RequestZone(js_sys::Intl::DateTimeFormat);

impl RequestZone {
    fn from_request(req: &Request) -> Option<Self> {
        use js_sys::Reflect;
        use worker::wasm_bindgen::JsCast;
        let cf = Reflect::get(req.inner(), &"cf".into()).ok()?;
        let name = Reflect::get(&cf, &"timezone".into()).ok()?.as_string()?;
        let plausible = !name.is_empty()
            && name.len() <= 64
            && name
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"/_+-".contains(&b));
        if !plausible {
            return None;
        }
        let opts = js_sys::Object::new();
        Reflect::set(&opts, &"timeZone".into(), &name.into()).ok()?;
        Reflect::set(&opts, &"timeZoneName".into(), &"longOffset".into()).ok()?;
        let intl = Reflect::get(&js_sys::global(), &"Intl".into()).ok()?;
        let ctor: js_sys::Function = Reflect::get(&intl, &"DateTimeFormat".into())
            .ok()?
            .dyn_into()
            .ok()?;
        // An unknown zone throws a RangeError here: no zone, then.
        let args = js_sys::Array::of2(&js_sys::Array::of1(&"en-US".into()), &opts);
        let f = Reflect::construct(&ctor, &args).ok()?;
        Some(Self(f.unchecked_into()))
    }
}

impl Zone for RequestZone {
    fn offset_at(&self, unix: i64) -> Option<i32> {
        use js_sys::Reflect;
        let at = js_sys::Date::new(&JsValue::from_f64(unix as f64 * 1000.0));
        self.0.format_to_parts(&at).iter().find_map(|p| {
            let kind = Reflect::get(&p, &"type".into()).ok()?.as_string()?;
            (kind == "timeZoneName")
                .then(|| Reflect::get(&p, &"value".into()).ok()?.as_string())
                .flatten()
                .and_then(|v| clock::parse_gmt_offset(&v))
        })
    }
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
        // Signage asks this origin's browser where it is (then falls back to
        // the request's own location) and may go fullscreen.
        "camera=(), microphone=(), geolocation=(self), fullscreen=(self), interest-cohort=(), \
         screen-wake-lock=(self)",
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
    json_cached(body, status, "private, no-store", cookies)
}

fn json_cached(
    body: &Value,
    status: u16,
    cache_control: &str,
    cookies: &[String],
) -> Result<Response> {
    let mut r = Response::from_json(body)?.with_status(status);
    let h = r.headers_mut();
    h.set("cache-control", cache_control)?;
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

/// The person-token exchange's share of a news read (exchange, ensure and
/// exchange again on a first sign-in). The read itself has the BFF's 5 s.
const EXCHANGE_BUDGET_MS: u64 = 4_000;

/// One call to a backend with the BFF's timeout: a weather Worker through
/// its service binding, or the Nyuchi API over HTTPS (with the person
/// token, when there is one). Never an error: a failure is an [`Outcome`].
async fn call_upstream(env: &Env, cfg: &Config, u: Upstream, token: Option<String>) -> Outcome {
    let attempt = async {
        let h = Headers::new();
        h.set("accept", "application/json")?;
        if let Some(t) = token.as_deref().filter(|_| u.person) {
            h.set("authorization", &format!("Bearer {t}"))?;
        }
        let mut init = RequestInit::new();
        init.with_method(Method::Get).with_headers(h);
        let req = Request::new_with_init(&u.url(&cfg.nyuchi_api_url), &init)?;
        let mut resp = match u.target.binding() {
            Some(b) => env.service(b)?.fetch_request(req).await?,
            None => Fetch::Request(req).send().await?,
        };
        let status = resp.status_code();
        let provider = resp.headers().get("x-weather-provider").ok().flatten();
        let body = resp.json::<Value>().await.ok();
        Ok::<_, Error>(Outcome::Answered {
            status,
            body,
            provider,
        })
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

/// A POST to the Nyuchi API as this app (its key pair in the headers, so
/// the API counts it against this app's own limit), with the BFF's
/// timeout. The status and the body text.
async fn api_post_as_app(
    cfg: &Config,
    key: &ApiKey,
    path: &str,
    content_type: &str,
    body: String,
) -> std::result::Result<(u16, String), ExchangeError> {
    let attempt = async {
        let h = Headers::new();
        h.set("content-type", content_type)?;
        h.set("accept", "application/json")?;
        h.set("x-client-id", &key.id)?;
        h.set("x-client-secret", &key.secret)?;
        let mut init = RequestInit::new();
        init.with_method(Method::Post)
            .with_headers(h)
            .with_body(Some(JsValue::from_str(&body)));
        let req = Request::new_with_init(&format!("{}{path}", cfg.nyuchi_api_url), &init)?;
        let mut resp = Fetch::Request(req).send().await?;
        Ok::<_, Error>((resp.status_code(), resp.text().await.unwrap_or_default()))
    };
    let timeout = Delay::from(Duration::from_millis(bff::UPSTREAM_TIMEOUT_MS));
    match select(pin!(attempt), pin!(timeout)).await {
        Either::Left((Ok(v), _)) => Ok(v),
        Either::Left((Err(e), _)) => Err(ExchangeError::Unavailable(e.to_string())),
        Either::Right(_) => Err(ExchangeError::Unavailable("timeout".into())),
    }
}

/// RFC 8693: the person's AuthKit access token for a person token.
async fn exchange(
    cfg: &Config,
    key: &ApiKey,
    subject: &str,
) -> std::result::Result<PersonToken, ExchangeError> {
    let (status, body) = api_post_as_app(
        cfg,
        key,
        "/v1/auth/token",
        "application/x-www-form-urlencoded",
        nyuchi::exchange_form(&key.id, &key.secret, subject),
    )
    .await?;
    if status == 200 {
        return serde_json::from_str(&body)
            .map_err(|_| ExchangeError::Unavailable("unreadable token response".into()));
    }
    Err(nyuchi::classify_exchange_failure(status, &body))
}

/// A first sign-in has no person yet: create them (idempotent).
async fn ensure_person(
    cfg: &Config,
    key: &ApiKey,
    subject: &str,
) -> std::result::Result<(), ExchangeError> {
    let (status, body) = api_post_as_app(
        cfg,
        key,
        "/v1/identity/persons/ensure",
        "application/json",
        nyuchi::ensure_body(subject).to_string(),
    )
    .await?;
    match status {
        200 | 201 => Ok(()),
        s => Err(nyuchi::classify_exchange_failure(s, &body)),
    }
}

/// The person token for this session: from the edge cache (keyed by a
/// hash of the AuthKit token, never the token itself), else exchanged and
/// cached until shortly before either token expires. `None` (logged) when
/// the app has no key pair or the API refuses: the read is then the public
/// one, and nobody is signed out for it.
async fn person_token(cfg: &Config, key: Option<&ApiKey>, s: &Session) -> Option<String> {
    let key = key?;
    let digest = Sha256::digest(s.access_token.as_bytes());
    let cache_key = format!("{}/__cache/person-token/{}", cfg.app_url, hex(&digest));
    let cache = Cache::default();
    if let Ok(Some(mut hit)) = cache.get(&cache_key, false).await
        && let Ok(t) = hit.text().await
        && !t.is_empty()
    {
        return Some(t);
    }
    let mut got = exchange(cfg, key, &s.access_token).await;
    if matches!(got, Err(ExchangeError::PersonNotFound)) {
        got = match ensure_person(cfg, key, &s.access_token).await {
            Ok(()) => exchange(cfg, key, &s.access_token).await,
            Err(e) => Err(e),
        };
    }
    match got {
        Ok(t) => {
            let ttl = nyuchi::token_ttl(t.expires_in, s.access_exp, now());
            if ttl > 0
                && let Ok(mut r) = Response::ok(t.access_token.clone())
            {
                // The Cache API keeps only shareable answers; this is this
                // colo's own cache, keyed by a hash of the AuthKit token,
                // and never reaches a browser.
                let _ = r
                    .headers_mut()
                    .set("cache-control", &format!("public, max-age={ttl}"));
                if let Err(e) = cache.put(&cache_key, r).await {
                    console_log!("person token not cached: {e}");
                }
            }
            Some(t.access_token)
        }
        Err(e) => {
            console_log!("token exchange: {e:?}");
            None
        }
    }
}

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    let cfg = config(&env);
    let url = req.url()?;
    let origin = url.origin().ascii_serialization();
    let r = route(url.path(), url.query().unwrap_or(""));
    let method = req.method();
    if !matches!(r, Route::SignOut) && !matches!(method, Method::Get | Method::Head) {
        return text("Method not allowed", 405);
    }

    // Only the routes that use a secret read the store: static files and
    // the public weather reads never wait on it.
    let secrets = match r.secret_use() {
        SecretUse::None => Secrets::default(),
        SecretUse::Session => {
            load_secrets(&env, &[secrets::WORKOS_API_KEY, secrets::SESSION_SECRET]).await
        }
        SecretUse::All => load_secrets(&env, &secrets::ALL).await,
    };
    let client_secret = secrets.workos_api_key.clone();
    let sealer = secrets.session_secret.as_deref().and_then(Sealer::new);
    let auth_ready = cfg.auth_configured() && client_secret.is_some() && sealer.is_some();
    let api_key = secrets.api_key();

    match r {
        Route::Health => {
            let bound = |t: Target| {
                if t.binding().is_some_and(|b| env.service(b).is_ok()) {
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
                    "api": if api_key.is_some() { "configured" } else { "not configured" },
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

        Route::WallMoved => {
            let to = match url.query() {
                Some(q) if !q.is_empty() => format!("/signage?{q}"),
                _ => "/signage".to_string(),
            };
            redirect(&to, 301, &[])
        }

        Route::Home | Route::Signage | Route::Dashboard | Route::Weather | Route::Portfolio => {
            let (s, cookies) =
                current_session(&req, &cfg, sealer.as_ref(), client_secret.as_deref()).await?;
            let (shell, vars) = match r {
                Route::Home => (pages::HOME, pages::home(&cfg, s.as_ref())),
                Route::Signage => (pages::SIGNAGE, pages::signage(&cfg, s.as_ref())),
                Route::Dashboard => (pages::DASHBOARD, pages::app(&cfg, s.as_ref(), "/dashboard")),
                Route::Weather => (
                    pages::WEATHER,
                    pages::app(&cfg, s.as_ref(), "/dashboard/weather"),
                ),
                _ => (
                    pages::PORTFOLIO,
                    pages::app(&cfg, s.as_ref(), "/dashboard/portfolio"),
                ),
            };
            page(&env, &cfg, &origin, shell, &vars, &cookies).await
        }

        Route::Api(b) => {
            let cf = req.cf();
            let query = url.query().unwrap_or("");
            let point = location::resolve_in(
                query,
                cf.and_then(|c| c.coordinates())
                    .map(|(lat, lon)| (f64::from(lat), f64::from(lon))),
                cf.and_then(|c| c.city()),
                cf.and_then(|c| c.country()).as_deref(),
            );
            // The request's own zone, only for the request's own location.
            let own = matches!(&point, Ok(p) if p.source == location::PointSource::Request);
            let zone = own.then(|| RequestZone::from_request(&req)).flatten();
            // News acts for the signed-in person when the app has its key
            // pair; otherwise it is the public read.
            let (token, cookies) = if b == Bff::News && api_key.is_some() {
                let (s, cookies) =
                    current_session(&req, &cfg, sealer.as_ref(), client_secret.as_deref()).await?;
                let token = match s.as_ref() {
                    // The exchange has its own budget, so exchange, ensure
                    // and the news read together stay inside the browser's
                    // 10 s: past it, the read is the public one.
                    Some(s) => {
                        let exchange = person_token(&cfg, api_key.as_ref(), s);
                        let budget = Delay::from(Duration::from_millis(EXCHANGE_BUDGET_MS));
                        match select(pin!(exchange), pin!(budget)).await {
                            Either::Left((t, _)) => t,
                            Either::Right(_) => {
                                console_log!("token exchange: over budget, reading public");
                                None
                            }
                        }
                    }
                    None => None,
                };
                (token, cookies)
            } else {
                (None, vec![])
            };
            let (env_r, cfg_r) = (&env, &cfg);
            let ctx = Ctx {
                point,
                query,
                zone: zone.as_ref().map(|z| z as &dyn Zone),
                now: now() as i64,
            };
            let Reply {
                status,
                body,
                cache_control,
            } = bff::run(b, ctx, move |u| async move {
                let as_person = token.is_some() && u.person;
                let o = call_upstream(env_r, cfg_r, u.clone(), token).await;
                // A refused person token (revoked, or its scope changed)
                // falls back to the public read, never to "degraded".
                match o {
                    Outcome::Answered {
                        status: 401 | 403, ..
                    } if as_person => {
                        console_log!(
                            "person token refused by {}: reading public",
                            u.target.service()
                        );
                        call_upstream(env_r, cfg_r, u, None).await
                    }
                    o => o,
                }
            })
            .await;
            let mut resp = json_cached(&body, status, &cache_control, &cookies)?;
            // News differs signed in and out: the browser keys its copy by
            // the session cookie.
            if b == Bff::News {
                resp.headers_mut().set("vary", "cookie")?;
            }
            Ok(resp)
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
