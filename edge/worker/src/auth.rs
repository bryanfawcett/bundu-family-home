//! WorkOS AuthKit: the pure parts of the code flow. The same flow as
//! mukoko-dev/super-app-web's `worker/src/auth.rs` (app.mukoko.com), with
//! this app's own cookie names.
//!
//! 1. `/sign-in` sends the browser to WorkOS's authorize URL with a random
//!    `state`, remembered in a short-lived host-only cookie with the page to
//!    come back to.
//! 2. AuthKit (accounts.mukoko.com) signs the person in and sends them to
//!    `/auth/callback?code=...&state=...`.
//! 3. The Worker checks `state` against the cookie, exchanges the code with
//!    WorkOS (`entry`), and seals the result into the session cookie.

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde::Deserialize;
use url::Url;

pub const STATE_COOKIE: &str = "__Host-mukoko_home_auth";
/// Ten minutes to finish signing in.
pub const STATE_MAX_AGE: u32 = 600;

/// A path on this app that is safe to return to after sign-in: absolute,
/// not protocol-relative, no backslashes or control characters, and not an
/// auth route. Anything else becomes `/`.
pub fn safe_return_to(candidate: Option<&str>) -> String {
    let Some(p) = candidate else {
        return "/".into();
    };
    let ok = p.starts_with('/')
        && !p.starts_with("//")
        && !p.contains('\\')
        && !p.chars().any(|c| c.is_control())
        && p.len() <= 512
        && !p.starts_with("/auth/")
        && !p.starts_with("/sign-in")
        && !p.starts_with("/sign-out");
    if ok { p.to_string() } else { "/".into() }
}

/// The authorize URL that starts the AuthKit flow.
pub fn authorize_url(api: &str, client_id: &str, redirect_uri: &str, state: &str) -> String {
    let mut u = Url::parse(&format!("{api}/user_management/authorize"))
        .expect("the WorkOS API origin is a valid URL");
    u.query_pairs_mut()
        .append_pair("response_type", "code")
        .append_pair("client_id", client_id)
        .append_pair("redirect_uri", redirect_uri)
        .append_pair("provider", "authkit")
        .append_pair("state", state);
    u.into()
}

/// The state cookie's value: `<state>.<return path, base64url>`.
pub fn state_cookie_value(state: &str, return_to: &str) -> String {
    format!("{state}.{}", URL_SAFE_NO_PAD.encode(return_to))
}

/// Check the callback's `state` against the cookie; the return path if they
/// match. Constant-time over the state.
pub fn check_state(cookie: Option<&str>, state: Option<&str>) -> Option<String> {
    let (expected, ret) = cookie?.split_once('.')?;
    let got = state?;
    if expected.len() < 32 || expected.len() != got.len() {
        return None;
    }
    let diff = expected
        .bytes()
        .zip(got.bytes())
        .fold(0u8, |acc, (a, b)| acc | (a ^ b));
    if diff != 0 {
        return None;
    }
    let ret = String::from_utf8(URL_SAFE_NO_PAD.decode(ret).ok()?).ok()?;
    Some(safe_return_to(Some(&ret)))
}

/// The WorkOS user, as much of it as the app keeps.
#[derive(Debug, Clone, Deserialize)]
pub struct WorkosUser {
    pub id: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub first_name: Option<String>,
    #[serde(default)]
    pub last_name: Option<String>,
}

/// `POST /user_management/authenticate`, for a code or a refresh token.
#[derive(Debug, Clone, Deserialize)]
pub struct Authenticated {
    pub user: Option<WorkosUser>,
    pub access_token: String,
    pub refresh_token: String,
}

/// The JSON body for exchanging a code.
pub fn code_body(client_id: &str, client_secret: &str, code: &str) -> serde_json::Value {
    serde_json::json!({
        "client_id": client_id,
        "client_secret": client_secret,
        "grant_type": "authorization_code",
        "code": code,
    })
}

/// The JSON body for refreshing a session.
pub fn refresh_body(client_id: &str, client_secret: &str, refresh: &str) -> serde_json::Value {
    serde_json::json!({
        "client_id": client_id,
        "client_secret": client_secret,
        "grant_type": "refresh_token",
        "refresh_token": refresh,
    })
}

/// The claims the app reads from a WorkOS access token: its expiry and the
/// WorkOS session id. The token came straight from WorkOS over TLS and is
/// then kept sealed, so it is read here, not verified; the Nyuchi API
/// verifies it against the AuthKit JWKS when the app exchanges it.
#[derive(Debug, Clone, Default, Deserialize, PartialEq, Eq)]
pub struct Claims {
    #[serde(default)]
    pub exp: u64,
    #[serde(default)]
    pub sid: Option<String>,
}

pub fn read_claims(jwt: &str) -> Option<Claims> {
    let payload = jwt.split('.').nth(1)?;
    serde_json::from_slice(&URL_SAFE_NO_PAD.decode(payload.trim_end_matches('=')).ok()?).ok()
}

/// WorkOS's logout URL, which ends the WorkOS session and comes back.
pub fn logout_url(api: &str, session_id: &str, return_to: &str) -> String {
    let mut u = Url::parse(&format!("{api}/user_management/sessions/logout"))
        .expect("the WorkOS API origin is a valid URL");
    u.query_pairs_mut()
        .append_pair("session_id", session_id)
        .append_pair("return_to", return_to);
    u.into()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A fresh random state per test run, as `/sign-in` makes one: 16
    /// random bytes, hex.
    fn state() -> String {
        let mut b = [0u8; 16];
        getrandom::getrandom(&mut b).unwrap();
        b.iter().map(|x| format!("{x:02x}")).collect()
    }

    #[test]
    fn return_paths() {
        assert_eq!(safe_return_to(Some("/wall")), "/wall");
        assert_eq!(safe_return_to(Some("/?x=1")), "/?x=1");
        for bad in [
            "https://evil.example/",
            "//evil.example",
            "/\\evil.example",
            "",
            "circles",
            "/auth/callback",
            "/sign-in",
            "/sign-out",
            "/a\nb",
        ] {
            assert_eq!(safe_return_to(Some(bad)), "/", "{bad:?}");
        }
        assert_eq!(safe_return_to(None), "/");
    }

    #[test]
    fn authorize() {
        let state = state();
        let u = authorize_url(
            "https://api.workos.com",
            "client_01",
            "https://home.mukoko.com/auth/callback",
            &state,
        );
        let parsed = Url::parse(&u).unwrap();
        assert_eq!(parsed.path(), "/user_management/authorize");
        let q: Vec<(String, String)> = parsed.query_pairs().into_owned().collect();
        assert!(q.contains(&("provider".into(), "authkit".into())));
        assert!(q.contains(&(
            "redirect_uri".into(),
            "https://home.mukoko.com/auth/callback".into()
        )));
        assert!(q.contains(&("state".into(), state)));
    }

    #[test]
    fn state_round_trip() {
        let state = state();
        let c = state_cookie_value(&state, "/wall");
        assert_eq!(
            check_state(Some(&c), Some(&state)).as_deref(),
            Some("/wall")
        );
        assert_eq!(check_state(Some(&c), Some(&self::state())), None);
        assert_eq!(check_state(Some(&c), None), None);
        assert_eq!(check_state(None, Some(&state)), None);
        assert_eq!(check_state(Some("short.Lw"), Some("short")), None);
        // A tampered return path is cleaned, not trusted.
        let evil = state_cookie_value(&state, "//evil.example");
        assert_eq!(check_state(Some(&evil), Some(&state)).as_deref(), Some("/"));
    }

    #[test]
    fn claims() {
        let payload =
            URL_SAFE_NO_PAD.encode(r#"{"exp":1800000000,"sid":"session_1","sub":"user_1"}"#);
        let jwt = format!("eyJhbGciOiJSUzI1NiJ9.{payload}.sig");
        assert_eq!(
            read_claims(&jwt),
            Some(Claims {
                exp: 1_800_000_000,
                sid: Some("session_1".into())
            })
        );
        assert_eq!(read_claims("nonsense"), None);
    }

    #[test]
    fn logout() {
        let u = logout_url(
            "https://api.workos.com",
            "session_1",
            "https://home.mukoko.com/",
        );
        assert!(u.starts_with("https://api.workos.com/user_management/sessions/logout?session_id=session_1&return_to=https%3A%2F%2Fhome.mukoko.com%2F"));
    }
}
