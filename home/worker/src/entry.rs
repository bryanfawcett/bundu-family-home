//! The fetch handler: the I/O around the native modules.

use crate::api;
use crate::config::Config;
use crate::cookies;
use crate::device_flow::{
    self, Authorization, FormFactor, PairState, PollOutcome, RefreshOutcome, TokenSet,
};
use crate::http::call;
use crate::person::{self, PersonSession, SignIn};
use crate::qr;
use crate::resilience::{CallError, Method as M, OutRequest, OutResponse, Policy};
use crate::route::{Route, Verb, route};
use crate::seal::{Sealer, sha256_hex};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use worker::*;

const ID_WORKER: &str = "id-worker";
const NYUCHI_API: &str = "nyuchi-api";
/// Request bodies the BFF accepts are small JSON objects.
const MAX_BODY: usize = 16 * 1024;
const VERSION: &str = env!("CARGO_PKG_VERSION");

// Cookie purposes (the AAD each sealed value is bound to).
const P_PAIR: &str = "pair";
const P_DEVICE: &str = "device";
const P_PERSON: &str = "person";
const P_SIGNIN: &str = "signin";
const P_TOKEN_CACHE: &str = "device-token-cache";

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

/// The cookie-sealing key, from the Cloudflare Secrets Store binding
/// `HOME_COOKIE_KEY`. `None` when the binding or the secret is missing:
/// everything that needs a cookie then answers 503.
async fn sealer(env: &Env) -> Option<Sealer> {
    let store = env.secret_store("HOME_COOKIE_KEY").ok()?;
    match store.get().await {
        Ok(Some(v)) => Sealer::new(v.trim()),
        Ok(None) => None,
        Err(e) => {
            console_warn!("HOME_COOKIE_KEY unreadable: {e}");
            None
        }
    }
}

fn config(env: &Env) -> Config {
    Config::from_lookup(|k| env.var(k).ok().map(|v| v.to_string()))
}

fn csp(local: bool) -> String {
    let base = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; \
     font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; \
     form-action 'self'; frame-ancestors 'none'";
    // `wrangler dev` serves plain http on loopback; never upgrade there.
    if local {
        base.to_string()
    } else {
        format!("{base}; upgrade-insecure-requests")
    }
}

fn secure(h: &Headers) -> Result<()> {
    h.set("x-content-type-options", "nosniff")?;
    h.set("referrer-policy", "no-referrer")?;
    h.set(
        "permissions-policy",
        "camera=(), microphone=(), geolocation=(), interest-cohort=()",
    )?;
    h.set(
        "strict-transport-security",
        "max-age=31536000; includeSubDomains",
    )?;
    h.set("cross-origin-opener-policy", "same-origin")?;
    Ok(())
}

fn json_response(status: u16, body: &Value, set_cookies: &[String]) -> Result<Response> {
    let mut r = Response::from_json(body)?.with_status(status);
    let h = r.headers_mut();
    h.set("cache-control", "no-store")?;
    secure(h)?;
    for c in set_cookies {
        h.append("set-cookie", c)?;
    }
    Ok(r)
}

fn error(status: u16, code: &str, message: &str) -> Result<Response> {
    json_response(status, &json!({"error": code, "message": message}), &[])
}

fn redirect(to: &str, set_cookies: &[String]) -> Result<Response> {
    let mut r = Response::empty()?.with_status(302);
    let h = r.headers_mut();
    h.set("location", to)?;
    h.set("cache-control", "no-store")?;
    secure(h)?;
    for c in set_cookies {
        h.append("set-cookie", c)?;
    }
    Ok(r)
}

fn text(status: u16, body: &str) -> Result<Response> {
    let mut r = Response::ok(body)?.with_status(status);
    r.headers_mut().set("cache-control", "no-store")?;
    secure(r.headers_mut())?;
    Ok(r)
}

fn cookie_header(req: &Request) -> String {
    req.headers()
        .get("cookie")
        .ok()
        .flatten()
        .unwrap_or_default()
}

fn open_cookie<T: for<'de> Deserialize<'de>>(
    req: &Request,
    sealer: &Sealer,
    name: &str,
    purpose: &str,
) -> Option<T> {
    let header = cookie_header(req);
    let raw = cookies::read(&header, name)?;
    sealer.open(purpose, raw, now())
}

fn seal_cookie<T: Serialize>(
    sealer: &Sealer,
    name: &str,
    purpose: &str,
    value: &T,
    max_age: u64,
) -> Result<String> {
    let sealed = sealer.seal(purpose, value, now() + max_age, random()?);
    Ok(cookies::set(name, &sealed, max_age))
}

async fn read_json(req: &mut Request) -> Option<Value> {
    let bytes = req.bytes().await.ok()?;
    if bytes.len() > MAX_BODY {
        return None;
    }
    if bytes.is_empty() {
        return Some(json!({}));
    }
    serde_json::from_slice(&bytes).ok()
}

/// A state-changing request must come from a page on this origin.
fn same_origin(req: &Request, origin: &str) -> bool {
    let from = req.headers().get("origin").ok().flatten();
    let site = req.headers().get("sec-fetch-site").ok().flatten();
    match (from.as_deref(), site.as_deref()) {
        (Some(o), _) => o == origin,
        (None, Some(s)) => s == "same-origin",
        (None, None) => false,
    }
}

fn unavailable(e: &CallError) -> Result<Response> {
    let code = match e {
        CallError::CircuitOpen => "circuit_open",
        CallError::Timeout => "timeout",
        CallError::Network(_) => "unreachable",
    };
    error(
        503,
        code,
        "The service is not answering right now. Try again shortly.",
    )
}

// ── The device ──────────────────────────────────────────────────────────

/// The paired device, sealed into the device cookie.
#[derive(Debug, Clone, Serialize, Deserialize)]
struct DeviceCred {
    rt: String,
    ff: FormFactor,
    paired_at: u64,
}

/// What the edge cache keeps for a refresh token (sealed; keyed by its
/// hash): the access token it earned, and the token it was rotated to.
#[derive(Debug, Clone, Serialize, Deserialize)]
struct TokenCacheEntry {
    at: String,
    at_exp: u64,
    next_rt: Option<String>,
}

fn token_cache_key(rt: &str) -> String {
    format!("https://mukoko-home.cache/device-token/{}", sha256_hex(rt))
}

async fn token_cache_get(sealer: &Sealer, rt: &str) -> Option<TokenCacheEntry> {
    let mut hit = Cache::default()
        .get(token_cache_key(rt), false)
        .await
        .ok()??;
    let body = hit.text().await.ok()?;
    sealer.open(P_TOKEN_CACHE, &body, now())
}

async fn token_cache_put(sealer: &Sealer, rt: &str, entry: &TokenCacheEntry, ttl: u64) {
    if ttl == 0 {
        return;
    }
    let sealed = match random() {
        Ok(n) => sealer.seal(P_TOKEN_CACHE, entry, now() + ttl, n),
        Err(_) => return,
    };
    let Ok(mut r) = Response::ok(sealed) else {
        return;
    };
    // Not `private`: the Cache API stores nothing marked private. The value
    // is sealed and its key is a hash, so the cache never holds a token in
    // the clear.
    let _ = r
        .headers_mut()
        .set("cache-control", &format!("max-age={ttl}"));
    if let Err(e) = Cache::default().put(token_cache_key(rt), r).await {
        console_log!("device token not cached: {e}");
    }
}

enum Access {
    Token { at: String, from_cache: bool },
    Revoked,
    Unavailable,
}

/// The device's access token for this request. Held only here, server-side:
/// from the edge cache while it is valid, otherwise from a refresh, which
/// rotates the refresh token and so the cookie (pushed to `set`).
///
/// A refresh token rotated by a request whose answer never reached the
/// device (the network dropped it) would, sent again, look like a replay
/// and revoke the session. So the old token's cache entry points at the new
/// one for two minutes, and a late request is given the new cookie instead
/// of refreshing again.
async fn device_access(
    cfg: &Config,
    sealer: &Sealer,
    cred: &DeviceCred,
    force: bool,
    set: &mut Vec<String>,
) -> Result<Access> {
    let t = now();
    if !force && let Some(hit) = token_cache_get(sealer, &cred.rt).await {
        if let Some(next) = &hit.next_rt {
            let moved = DeviceCred {
                rt: next.clone(),
                ..cred.clone()
            };
            set.push(seal_cookie(
                sealer,
                cookies::DEVICE,
                P_DEVICE,
                &moved,
                cookies::DEVICE_MAX_AGE,
            )?);
        }
        if hit.at_exp > t + 30 {
            return Ok(Access::Token {
                at: hit.at,
                from_cache: true,
            });
        }
        if let Some(next) = hit.next_rt {
            // Only the newer token may refresh now.
            return Box::pin(device_access(
                cfg,
                sealer,
                &DeviceCred {
                    rt: next,
                    ..cred.clone()
                },
                true,
                set,
            ))
            .await;
        }
    }

    let req = OutRequest::new(M::Post, format!("{}/oauth/token", cfg.id_worker_url))
        .form(device_flow::refresh_form(cred.ff, &cred.rt));
    let resp = match call(ID_WORKER, &req, Policy::WRITE).await {
        Ok(r) => r,
        Err(_) => return Ok(Access::Unavailable),
    };
    match device_flow::classify_refresh(resp.status, &resp.json()) {
        RefreshOutcome::Fresh(tokens) => {
            let at_exp = tokens.access_exp(t);
            let new_rt = tokens
                .refresh_token
                .clone()
                .unwrap_or_else(|| cred.rt.clone());
            let fresh = DeviceCred {
                rt: new_rt.clone(),
                ..cred.clone()
            };
            set.retain(|c| !c.starts_with(cookies::DEVICE));
            set.push(seal_cookie(
                sealer,
                cookies::DEVICE,
                P_DEVICE,
                &fresh,
                cookies::DEVICE_MAX_AGE,
            )?);
            let ttl = at_exp.saturating_sub(t + 30);
            token_cache_put(
                sealer,
                &new_rt,
                &TokenCacheEntry {
                    at: tokens.access_token.clone(),
                    at_exp,
                    next_rt: None,
                },
                ttl,
            )
            .await;
            if new_rt != cred.rt {
                token_cache_put(
                    sealer,
                    &cred.rt,
                    &TokenCacheEntry {
                        at: tokens.access_token.clone(),
                        at_exp,
                        next_rt: Some(new_rt),
                    },
                    120,
                )
                .await;
            }
            Ok(Access::Token {
                at: tokens.access_token,
                from_cache: false,
            })
        }
        RefreshOutcome::Revoked => Ok(Access::Revoked),
        RefreshOutcome::Unavailable => Ok(Access::Unavailable),
    }
}

fn unpaired(reason: &str, mut set: Vec<String>) -> Result<Response> {
    set.retain(|c| !c.starts_with(cookies::DEVICE));
    set.push(cookies::clear(cookies::DEVICE));
    json_response(200, &json!({"status": "unpaired", "reason": reason}), &set)
}

async fn pair_start(
    mut req: Request,
    cfg: &Config,
    sealer: &Sealer,
    origin: &str,
) -> Result<Response> {
    let body = read_json(&mut req).await.unwrap_or_else(|| json!({}));
    let ff = FormFactor::parse(
        body.get("form_factor")
            .and_then(Value::as_str)
            .unwrap_or("display"),
    );
    let ua = req.headers().get("user-agent")?.unwrap_or_default();
    let meta = device_flow::device_meta(ff, &ua);
    let out = OutRequest::new(
        M::Post,
        format!("{}/oauth/device_authorization", cfg.id_worker_url),
    )
    .form(device_flow::authorization_form(&meta));
    let resp = match call(ID_WORKER, &out, Policy::WRITE).await {
        Ok(r) => r,
        Err(e) => return unavailable(&e),
    };
    if !resp.ok() {
        let (code, _) = api::error_of(&resp.json());
        let status = if resp.status >= 500 || resp.status == 429 {
            503
        } else {
            502
        };
        return error(
            status,
            code.as_deref().unwrap_or("pairing_refused"),
            "Pairing could not start.",
        );
    }
    let Ok(a) = serde_json::from_value::<Authorization>(resp.json()) else {
        return error(502, "bad_upstream", "Pairing could not start.");
    };
    let t = now();
    let state = PairState::new(&a, ff, t);
    let cookie = seal_cookie(sealer, cookies::PAIR, P_PAIR, &state, a.expires_in)?;
    let vuri = cfg.verification_uri(origin);
    let complete = format!("{vuri}?code={}", a.user_code);
    json_response(
        200,
        &json!({
            "user_code": device_flow::display_user_code(&a.user_code),
            "verification_uri": vuri,
            "verification_uri_complete": complete,
            "expires_in": a.expires_in,
            "expires_at": state.expires_at,
            "interval": state.interval,
            "qr_svg": qr::svg(&complete),
            "form_factor": ff.as_str(),
        }),
        &[cookie],
    )
}

async fn pair_poll(req: &Request, cfg: &Config, sealer: &Sealer) -> Result<Response> {
    let t = now();
    let Some(mut state) = open_cookie::<PairState>(req, sealer, cookies::PAIR, P_PAIR) else {
        return json_response(
            200,
            &json!({"status": "none"}),
            &[cookies::clear(cookies::PAIR)],
        );
    };
    if state.expired(t) {
        return json_response(
            200,
            &json!({"status": "expired"}),
            &[cookies::clear(cookies::PAIR)],
        );
    }
    if state.too_soon(t) {
        return json_response(
            200,
            &json!({"status": "pending", "interval": state.interval, "retry_in": state.next_poll_at - t}),
            &[],
        );
    }
    let out = OutRequest::new(M::Post, format!("{}/oauth/token", cfg.id_worker_url))
        .form(state.poll_form());
    let outcome = match call(ID_WORKER, &out, Policy::WRITE).await {
        Ok(r) => device_flow::classify_poll(r.status, &r.json()),
        Err(_) => PollOutcome::Unavailable,
    };
    let done = |status: &str| {
        json_response(
            200,
            &json!({"status": status}),
            &[cookies::clear(cookies::PAIR)],
        )
    };
    match outcome {
        PollOutcome::Approved(tokens) => approved(sealer, state.form_factor, tokens).await,
        PollOutcome::Denied => done("denied"),
        PollOutcome::Expired => done("expired"),
        PollOutcome::Failed(code) => {
            console_warn!("pairing failed: {code}");
            json_response(
                200,
                &json!({"status": "failed", "error": code}),
                &[cookies::clear(cookies::PAIR)],
            )
        }
        o @ (PollOutcome::Pending | PollOutcome::SlowDown | PollOutcome::Unavailable) => {
            state.after_poll(&o, t);
            let max_age = state.expires_at.saturating_sub(t).max(1);
            let cookie = seal_cookie(sealer, cookies::PAIR, P_PAIR, &state, max_age)?;
            json_response(
                200,
                &json!({
                    "status": "pending",
                    "interval": state.interval,
                    "retry_in": state.next_poll_at - t,
                    "slow_down": matches!(o, PollOutcome::SlowDown),
                    "degraded": matches!(o, PollOutcome::Unavailable),
                }),
                &[cookie],
            )
        }
    }
}

async fn approved(sealer: &Sealer, ff: FormFactor, tokens: TokenSet) -> Result<Response> {
    let t = now();
    let Some(rt) = tokens.refresh_token.clone() else {
        return error(502, "bad_upstream", "No refresh token.");
    };
    let cred = DeviceCred {
        rt: rt.clone(),
        ff,
        paired_at: t,
    };
    let at_exp = tokens.access_exp(t);
    token_cache_put(
        sealer,
        &rt,
        &TokenCacheEntry {
            at: tokens.access_token,
            at_exp,
            next_rt: None,
        },
        at_exp.saturating_sub(t + 30),
    )
    .await;
    let device = seal_cookie(
        sealer,
        cookies::DEVICE,
        P_DEVICE,
        &cred,
        cookies::DEVICE_MAX_AGE,
    )?;
    json_response(
        200,
        &json!({"status": "approved"}),
        &[device, cookies::clear(cookies::PAIR)],
    )
}

async fn api_as(
    token: &str,
    cfg: &Config,
    method: M,
    path: &str,
    body: Option<&Value>,
) -> std::result::Result<OutResponse, CallError> {
    let mut out = OutRequest::new(method, format!("{}{path}", cfg.nyuchi_api_url)).bearer(token);
    if let Some(b) = body {
        out = out.json(b);
    }
    let policy = if method.idempotent() {
        Policy::READ
    } else {
        Policy::WRITE
    };
    call(NYUCHI_API, &out, policy).await
}

async fn display_sync(req: &Request, cfg: &Config, sealer: &Sealer) -> Result<Response> {
    let Some(cred) = open_cookie::<DeviceCred>(req, sealer, cookies::DEVICE, P_DEVICE) else {
        return json_response(
            200,
            &json!({"status": "unpaired", "reason": "no_device"}),
            &[],
        );
    };
    let mut set = vec![];
    let mut force = false;
    let (token, me) = loop {
        let token = match device_access(cfg, sealer, &cred, force, &mut set).await? {
            Access::Token { at, from_cache } => (at, from_cache),
            Access::Revoked => return unpaired("revoked", set),
            Access::Unavailable => {
                return json_response(
                    200,
                    &json!({"status": "degraded", "error": "identity_unavailable"}),
                    &set,
                );
            }
        };
        let me = match api_as(&token.0, cfg, M::Get, "/v1/devices/me", None).await {
            Ok(r) => r,
            Err(e) => {
                return json_response(
                    200,
                    &json!({"status": "degraded", "error": e.to_string()}),
                    &set,
                );
            }
        };
        if matches!(me.status, 401 | 403) && token.1 && !force {
            // A cached token the API no longer accepts: refresh once.
            force = true;
            continue;
        }
        break (token.0, me);
    };
    match me.status {
        200..=299 => {}
        401 | 403 | 404 | 410 => return unpaired("revoked", set),
        s => {
            return json_response(
                200,
                &json!({"status": "degraded", "error": format!("devices_http_{s}")}),
                &set,
            );
        }
    }
    let me_body = me.json();
    let device = api::display_device(&me_body);
    let profile = api::profile_from(api::payload(&me_body));

    let heartbeat = api_as(
        &token,
        cfg,
        M::Post,
        "/v1/devices/me/heartbeat",
        Some(&json!({"app_version": VERSION, "form_factor": cred.ff.as_str()})),
    )
    .await
    .map(|r| r.ok())
    .unwrap_or(false);

    let (weather, weather_status) = match &profile.weather {
        None => (Value::Null, "not_set"),
        Some(place) => {
            let out = OutRequest::new(
                M::Get,
                format!("{}{}", cfg.nyuchi_api_url, api::forecast_path(place, 4)),
            );
            match call(NYUCHI_API, &out, Policy::READ).await {
                Ok(r) if r.ok() => match api::forecast(&r.json()) {
                    Some(f) => (f, "ok"),
                    None => (Value::Null, "unavailable"),
                },
                Ok(r) if r.status == 404 => (Value::Null, "unknown_place"),
                _ => (Value::Null, "unavailable"),
            }
        }
    };

    json_response(
        200,
        &json!({
            "status": "ok",
            "device": device,
            "profile": profile,
            "weather": weather,
            "weather_status": weather_status,
            "heartbeat": heartbeat,
            "server_time": now(),
        }),
        &set,
    )
}

// ── The person ──────────────────────────────────────────────────────────

async fn sign_in(url: &Url, cfg: &Config, sealer: &Sealer, origin: &str) -> Result<Response> {
    if !cfg.signin_configured() {
        return text(
            503,
            "Sign-in is not set up yet (SIGNIN_CLIENT_ID). Please try again later.",
        );
    }
    let next = person::safe_next(
        url.query_pairs()
            .find(|(k, _)| k == "next")
            .map(|(_, v)| v.into_owned())
            .as_deref(),
    );
    let nonce = hex(&random::<16>()?);
    let rt = person::return_to(origin, &nonce);
    let out = OutRequest::new(
        M::Get,
        format!(
            "{}{}",
            cfg.nyuchi_api_url,
            person::login_path(&cfg.signin_client_id, &rt)
        ),
    );
    let resp = match call(NYUCHI_API, &out, Policy::READ).await {
        Ok(r) => r,
        Err(_) => {
            return text(
                503,
                "Sign-in is not answering right now. Please try again shortly.",
            );
        }
    };
    let Some(to) = resp
        .ok()
        .then(|| person::authorization_url(&resp.json(), &cfg.nyuchi_api_url))
        .flatten()
    else {
        console_warn!("sign-in: the Nyuchi API answered {}", resp.status);
        return text(502, "We couldn't start sign-in. Please try again.");
    };
    let state = SignIn { nonce, next };
    let cookie = seal_cookie(
        sealer,
        cookies::SIGNIN,
        P_SIGNIN,
        &state,
        cookies::SIGNIN_MAX_AGE,
    )?;
    redirect(&to, &[cookie])
}

async fn session(mut req: Request, cfg: &Config, sealer: &Sealer) -> Result<Response> {
    let Some(body) = read_json(&mut req).await else {
        return error(400, "invalid_request", "Expected a small JSON body.");
    };
    let token = body
        .get("access_token")
        .and_then(Value::as_str)
        .unwrap_or("");
    let nonce = body.get("state").and_then(Value::as_str).unwrap_or("");
    let Some(pending) = open_cookie::<SignIn>(&req, sealer, cookies::SIGNIN, P_SIGNIN) else {
        return error(403, "no_signin", "Start sign-in again.");
    };
    if nonce.is_empty()
        || !person::same(&pending.nonce, nonce)
        || token.is_empty()
        || token.len() > 8192
    {
        return json_response(
            403,
            &json!({"error": "state_mismatch", "message": "Start sign-in again."}),
            &[cookies::clear(cookies::SIGNIN)],
        );
    }
    let me = match api_as(token, cfg, M::Get, "/v1/auth/me", None).await {
        Ok(r) => r,
        Err(e) => return unavailable(&e),
    };
    if !me.ok() {
        let status = if me.status >= 500 { 503 } else { 401 };
        return json_response(
            status,
            &json!({"error": "invalid_token", "message": "Sign-in did not complete."}),
            &[cookies::clear(cookies::SIGNIN)],
        );
    }
    let Some((person_id, name)) = person::me_from(&me.json()) else {
        return error(502, "bad_upstream", "Sign-in did not complete.");
    };
    let t = now();
    let exp = person::jwt_claims(token)
        .and_then(|c| c.exp)
        .unwrap_or(t + cookies::PERSON_MAX_AGE);
    let max_age = exp.saturating_sub(t).min(cookies::PERSON_MAX_AGE);
    if max_age < 60 {
        return error(401, "invalid_token", "That sign-in has already expired.");
    }
    let s = PersonSession {
        token: token.to_string(),
        person_id,
        name,
        exp,
    };
    let cookie = seal_cookie(sealer, cookies::PERSON, P_PERSON, &s, max_age)?;
    json_response(
        200,
        &json!({"ok": true, "next": pending.next}),
        &[cookie, cookies::clear(cookies::SIGNIN)],
    )
}

fn signed_out() -> Result<Response> {
    json_response(
        401,
        &json!({"error": "signed_out", "message": "Sign in with Mukoko to continue."}),
        &[cookies::clear(cookies::PERSON)],
    )
}

/// Pass an API answer to the page: 2xx as `ok`, the API's 4xx as itself,
/// anything else as 503.
fn relay(
    resp: std::result::Result<OutResponse, CallError>,
    ok: impl FnOnce(&Value) -> Value,
) -> Result<Response> {
    match resp {
        Err(e) => unavailable(&e),
        Ok(r) if r.ok() => json_response(r.status, &ok(&r.json()), &[]),
        Ok(r) if r.status == 401 => signed_out(),
        Ok(r) if (400..500).contains(&r.status) => {
            let (code, msg) = api::error_of(&r.json());
            json_response(
                r.status,
                &json!({"error": code.unwrap_or_else(|| format!("http_{}", r.status)), "message": msg}),
                &[],
            )
        }
        Ok(r) => error(
            503,
            "upstream_error",
            &format!("The Nyuchi API answered {}.", r.status),
        ),
    }
}

async fn person_route(
    mut req: Request,
    r: Route,
    url: &Url,
    cfg: &Config,
    sealer: &Sealer,
) -> Result<Response> {
    let who = open_cookie::<PersonSession>(&req, sealer, cookies::PERSON, P_PERSON);
    if let Route::Me = r {
        return json_response(
            200,
            &match &who {
                Some(p) => json!({"signed_in": true, "name": p.name, "expires_at": p.exp}),
                None => json!({"signed_in": false, "signin_configured": cfg.signin_configured()}),
            },
            &[],
        );
    }
    let Some(who) = who else {
        return signed_out();
    };
    let tok = who.token.as_str();
    let body = if matches!(
        r,
        Route::PairingApprove(_) | Route::DeviceUpdate(_) | Route::DeviceProfile(_)
    ) {
        match read_json(&mut req).await {
            Some(b) => b,
            None => return error(400, "invalid_request", "Expected a small JSON body."),
        }
    } else {
        Value::Null
    };
    let id = |s: &str| api::safe_segment(s).map(str::to_string);
    match r {
        Route::Households => relay(
            api_as(tok, cfg, M::Get, "/v1/family/list", None).await,
            |b| json!({"households": api::households(b)}),
        ),
        Route::Pairing(code) | Route::PairingApprove(code) | Route::PairingDeny(code)
            if device_flow::normalize_user_code(&code).is_none() =>
        {
            error(
                400,
                "invalid_code",
                "That code doesn't look right. Check it on the screen.",
            )
        }
        Route::Pairing(code) => {
            let code = device_flow::normalize_user_code(&code).unwrap_or_default();
            relay(
                api_as(
                    tok,
                    cfg,
                    M::Get,
                    &format!("/v1/devices/pairings/{code}"),
                    None,
                )
                .await,
                |b| json!({"pairing": api::pairing(b)}),
            )
        }
        Route::PairingApprove(code) => {
            let code = device_flow::normalize_user_code(&code).unwrap_or_default();
            let household = body
                .get("household_id")
                .and_then(Value::as_str)
                .and_then(id);
            let name = body
                .get("name")
                .and_then(Value::as_str)
                .and_then(|n| api::clean_text(n, api::NAME_MAX));
            let room = body
                .get("room")
                .and_then(Value::as_str)
                .and_then(|n| api::clean_text(n, api::ROOM_MAX));
            let (Some(household), Some(name)) = (household, name) else {
                return error(
                    400,
                    "invalid_request",
                    "Choose a household and give the screen a name.",
                );
            };
            let b = api::approve_body(&household, &name, room.as_deref());
            relay(
                api_as(
                    tok,
                    cfg,
                    M::Post,
                    &format!("/v1/devices/pairings/{code}/approve"),
                    Some(&b),
                )
                .await,
                |b| json!({"ok": true, "device": api::device(api::payload(b))}),
            )
        }
        Route::PairingDeny(code) => {
            let code = device_flow::normalize_user_code(&code).unwrap_or_default();
            relay(
                api_as(
                    tok,
                    cfg,
                    M::Post,
                    &format!("/v1/devices/pairings/{code}/deny"),
                    Some(&json!({})),
                )
                .await,
                |_| json!({"ok": true}),
            )
        }
        Route::Devices => {
            let household = url
                .query_pairs()
                .find(|(k, _)| k == "household")
                .and_then(|(_, v)| id(&v));
            let Some(household) = household else {
                return error(400, "invalid_request", "Choose a household.");
            };
            let q = url::form_urlencoded::Serializer::new(String::new())
                .append_pair("entity_id", &household)
                .finish();
            relay(
                api_as(tok, cfg, M::Get, &format!("/v1/devices?{q}"), None).await,
                |b| json!({"devices": api::devices(b)}),
            )
        }
        Route::DeviceUpdate(device) => {
            let Some(device) = id(&device) else {
                return error(400, "invalid_request", "Unknown device.");
            };
            let mut patch = serde_json::Map::new();
            if let Some(n) = body.get("name").and_then(Value::as_str) {
                match api::clean_text(n, api::NAME_MAX) {
                    Some(n) => patch.insert("name".into(), n.into()),
                    None => return error(400, "invalid_request", "A screen needs a name."),
                };
            }
            if let Some(room) = body.get("room").and_then(Value::as_str) {
                patch.insert(
                    "room".into(),
                    api::clean_text(room, api::ROOM_MAX)
                        .map(Value::from)
                        .unwrap_or(Value::Null),
                );
            }
            if patch.is_empty() {
                return error(400, "invalid_request", "Nothing to change.");
            }
            relay(
                api_as(
                    tok,
                    cfg,
                    M::Patch,
                    &format!("/v1/devices/{device}"),
                    Some(&Value::Object(patch)),
                )
                .await,
                |b| json!({"ok": true, "device": api::device(api::payload(b))}),
            )
        }
        Route::DeviceRevoke(device) => {
            let Some(device) = id(&device) else {
                return error(400, "invalid_request", "Unknown device.");
            };
            relay(
                api_as(
                    tok,
                    cfg,
                    M::Post,
                    &format!("/v1/devices/{device}/revoke"),
                    Some(&json!({})),
                )
                .await,
                |_| json!({"ok": true}),
            )
        }
        Route::DeviceProfile(device) => {
            let Some(device) = id(&device) else {
                return error(400, "invalid_request", "Unknown device.");
            };
            let Some(profile) = api::profile_body(&body) else {
                return error(400, "invalid_request", "Nothing valid to save.");
            };
            relay(
                api_as(
                    tok,
                    cfg,
                    M::Put,
                    &format!("/v1/devices/{device}/profile"),
                    Some(&profile),
                )
                .await,
                |b| json!({"ok": true, "profile": api::profile_from(api::payload(b))}),
            )
        }
        _ => error(404, "not_found", "Not found."),
    }
}

// ── Static assets ──────────────────────────────────────────────────────

async fn asset(req: Request, env: &Env, local: bool) -> Result<Response> {
    let resp = env.assets("ASSETS")?.fetch_request(req).await?;
    let status = resp.status_code();
    let headers = Headers::new();
    for (k, v) in resp.headers().entries() {
        headers.set(&k, &v)?;
    }
    let ct = headers.get("content-type")?.unwrap_or_default();
    if ct.starts_with("text/html") {
        headers.set("content-security-policy", &csp(local))?;
        headers.set("cache-control", "no-cache")?;
    }
    secure(&headers)?;
    let mut resp = resp;
    let out = match resp.stream() {
        Ok(b) => Response::from_stream(b)?,
        Err(_) => Response::empty()?,
    };
    Ok(out.with_status(status).with_headers(headers))
}

// ── The handler ────────────────────────────────────────────────────────

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    let cfg = config(&env);
    let url = req.url()?;
    let origin = url.origin().ascii_serialization();
    let verb = match req.method() {
        Method::Get => Verb::Get,
        Method::Head => Verb::Head,
        Method::Post => Verb::Post,
        Method::Put => Verb::Put,
        Method::Patch => Verb::Patch,
        Method::Delete => Verb::Delete,
        _ => Verb::Other,
    };
    let r = route(verb, url.path());
    match r {
        Route::Asset => {
            let local = matches!(url.host_str(), Some("localhost" | "127.0.0.1"));
            return asset(req, &env, local).await;
        }
        Route::NotFound => return error(404, "not_found", "Not found."),
        Route::MethodNotAllowed => return error(405, "method_not_allowed", "Method not allowed."),
        _ => {}
    }
    if r.mutates() && !same_origin(&req, &origin) {
        return error(403, "cross_origin", "Requests must come from this site.");
    }
    let sealer = sealer(&env).await;
    if let Route::Health = r {
        return json_response(
            200,
            &json!({
                "status": "ok",
                "service": "mukoko-home",
                "version": VERSION,
                "cookie_key": if sealer.is_some() { "configured" } else { "missing" },
                "signin": if cfg.signin_configured() { "configured" } else { "not configured" },
            }),
            &[],
        );
    }
    let Some(sealer) = sealer else {
        console_error!("HOME_COOKIE_KEY is missing from the Secrets Store binding");
        return error(
            503,
            "not_configured",
            "This screen isn't set up yet. Please try again later.",
        );
    };
    match r {
        Route::PairStart => pair_start(req, &cfg, &sealer, &origin).await,
        Route::PairPoll => pair_poll(&req, &cfg, &sealer).await,
        Route::PairForget => json_response(
            200,
            &json!({"status": "unpaired"}),
            &[
                cookies::clear(cookies::PAIR),
                cookies::clear(cookies::DEVICE),
            ],
        ),
        Route::DisplaySync => display_sync(&req, &cfg, &sealer).await,
        Route::SignIn => sign_in(&url, &cfg, &sealer, &origin).await,
        Route::Session => session(req, &cfg, &sealer).await,
        Route::SignOut => json_response(
            200,
            &json!({"ok": true}),
            &[cookies::clear(cookies::PERSON)],
        ),
        other => person_route(req, other, &url, &cfg, &sealer).await,
    }
}
