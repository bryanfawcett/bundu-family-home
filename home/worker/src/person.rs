//! A person on `/link` and `/devices`: "Sign in with Nyuchi".
//!
//! The Nyuchi API's documented flow for a user-facing app (api-gateway
//! docs/AUTH.md, "If you're building a user-facing app"): this app is a
//! registered sign-in app (`nya_...`, a public id with no secret, its
//! origins registered with `POST /v1/auth-apps`). No WorkOS client and no
//! WorkOS permission of its own:
//!
//! 1. `GET /auth/signin?next=/link?code=...`: the Worker asks
//!    `GET {NYUCHI_API}/v1/auth/workos/login?client_id=nya_...&return_to=
//!    {origin}/auth/callback?s=<nonce>` for the AuthKit URL, remembers the
//!    nonce and `next` in a sealed cookie, and redirects there.
//! 2. The person signs in at identity (WorkOS AuthKit). The Nyuchi API
//!    sends the browser to `/auth/callback?s=<nonce>#access_token=...`: the
//!    token is in the fragment, so it never reaches a server log.
//! 3. The callback page posts the token and the nonce to
//!    `POST /api/auth/session` and wipes the fragment. The Worker checks the
//!    nonce against its cookie (no login CSRF), checks the token with
//!    `GET /v1/auth/me`, and seals it into an httpOnly cookie. From then on
//!    only the Worker holds it.

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// The few claims the Worker reads from a token it received over TLS from
/// the issuer. Read, not verified: the Nyuchi API verifies every token it
/// is sent.
#[derive(Debug, Clone, Default, Deserialize, PartialEq, Eq)]
pub struct Claims {
    #[serde(default)]
    pub exp: Option<u64>,
    #[serde(default)]
    pub sub: Option<String>,
}

pub fn jwt_claims(jwt: &str) -> Option<Claims> {
    let payload = jwt.split('.').nth(1)?;
    serde_json::from_slice(&URL_SAFE_NO_PAD.decode(payload.trim_end_matches('=')).ok()?).ok()
}

/// A path on this app that is safe to return to: absolute, not
/// protocol-relative, no backslash or control character, not an auth
/// route, and one of the person pages. Anything else is `/link`.
pub fn safe_next(candidate: Option<&str>) -> String {
    let Some(p) = candidate else {
        return "/link".into();
    };
    let path = p.split(['?', '#']).next().unwrap_or("");
    let ok = p.starts_with('/')
        && !p.starts_with("//")
        && !p.contains('\\')
        && !p.chars().any(|c| c.is_control())
        && p.len() <= 256
        && matches!(path, "/link" | "/devices");
    if ok { p.to_string() } else { "/link".into() }
}

/// A sign-in in progress, sealed into the sign-in cookie.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SignIn {
    pub nonce: String,
    pub next: String,
}

/// The `return_to` the Nyuchi API sends the person back to.
pub fn return_to(origin: &str, nonce: &str) -> String {
    let mut u = url::Url::parse(origin).expect("the request origin is a URL");
    u.set_path("/auth/callback");
    u.query_pairs_mut().append_pair("s", nonce);
    u.into()
}

/// `GET /v1/auth/workos/login`: the path and query.
pub fn login_path(client_id: &str, return_to: &str) -> String {
    let q = url::form_urlencoded::Serializer::new(String::new())
        .append_pair("client_id", client_id)
        .append_pair("return_to", return_to)
        .finish();
    format!("/v1/auth/workos/login?{q}")
}

/// The AuthKit URL from the login answer, if it is an https URL. Plain
/// http is accepted only from a loopback API (local development against
/// the mock), and only for that same loopback origin.
pub fn authorization_url(body: &Value, api_url: &str) -> Option<String> {
    let u = body.get("authorization_url")?.as_str()?;
    let parsed = url::Url::parse(u).ok()?;
    if parsed.scheme() == "https" {
        return Some(u.to_string());
    }
    let api = url::Url::parse(api_url).ok()?;
    let loopback = matches!(api.host_str(), Some("127.0.0.1" | "localhost"));
    (loopback && parsed.scheme() == "http" && parsed.origin() == api.origin())
        .then(|| u.to_string())
}

/// Constant-time equality for the nonce.
pub fn same(a: &str, b: &str) -> bool {
    a.len() == b.len()
        && a.bytes()
            .zip(b.bytes())
            .fold(0u8, |acc, (x, y)| acc | (x ^ y))
            == 0
}

/// The signed-in person, sealed into the person cookie.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct PersonSession {
    pub token: String,
    pub person_id: String,
    pub name: String,
    /// Unix seconds: the token's own expiry.
    pub exp: u64,
}

/// The person's id and a display name from `GET /v1/auth/me`.
pub fn me_from(body: &Value) -> Option<(String, String)> {
    let d = body.get("data").unwrap_or(body);
    let id = d
        .get("id")
        .or_else(|| d.get("_id"))
        .or_else(|| d.get("person_id"))
        .or_else(|| d.get("sub"))
        .and_then(Value::as_str)?
        .to_string();
    let name = [
        "given_name",
        "first_name",
        "givenName",
        "name",
        "display_name",
    ]
    .iter()
    .find_map(|k| d.get(*k).and_then(Value::as_str))
    .unwrap_or("")
    .to_string();
    Some((id, name))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn jwt(payload: &str) -> String {
        format!(
            "eyJhbGciOiJFUzI1NiJ9.{}.sig",
            URL_SAFE_NO_PAD.encode(payload)
        )
    }

    #[test]
    fn claims() {
        let c = jwt_claims(&jwt(r#"{"exp":1800000000,"sub":"p_1","aud":"device"}"#)).unwrap();
        assert_eq!(c.exp, Some(1_800_000_000));
        assert_eq!(c.sub.as_deref(), Some("p_1"));
        assert_eq!(jwt_claims("nonsense"), None);
    }

    #[test]
    fn next_paths() {
        assert_eq!(
            safe_next(Some("/link?code=KTQB4RMX")),
            "/link?code=KTQB4RMX"
        );
        assert_eq!(safe_next(Some("/devices")), "/devices");
        for bad in [
            "https://evil.example/link",
            "//evil.example/link",
            "/\\evil",
            "/display",
            "/auth/callback",
            "/link\n",
            "",
        ] {
            assert_eq!(safe_next(Some(bad)), "/link", "{bad:?}");
        }
        assert_eq!(safe_next(None), "/link");
    }

    #[test]
    fn login() {
        let rt = return_to("https://mukoko-home.example.workers.dev", "abc123");
        assert_eq!(
            rt,
            "https://mukoko-home.example.workers.dev/auth/callback?s=abc123"
        );
        let p = login_path("nya_1", &rt);
        assert!(p.starts_with("/v1/auth/workos/login?client_id=nya_1&return_to=https%3A%2F%2F"));
        let api = "https://api.nyuchi.com";
        let au = |u: &str, base: &str| authorization_url(&json!({ "authorization_url": u }), base);
        assert_eq!(
            au("https://accounts.mukoko.com/x", api).as_deref(),
            Some("https://accounts.mukoko.com/x")
        );
        assert_eq!(au("javascript:alert(1)", api), None);
        assert_eq!(au("http://evil.example/x", api), None);
        assert_eq!(authorization_url(&json!({}), api), None);
        let local = "http://127.0.0.1:18790";
        assert!(au("http://127.0.0.1:18790/authorize", local).is_some());
        assert_eq!(au("http://127.0.0.1:9/authorize", local), None);
    }

    #[test]
    fn nonce_compare() {
        assert!(same("abc", "abc"));
        assert!(!same("abc", "abd"));
        assert!(!same("abc", "abcd"));
    }

    #[test]
    fn me() {
        assert_eq!(
            me_from(&json!({"data": {"id": "p_1", "given_name": "Tendai"}})),
            Some(("p_1".into(), "Tendai".into()))
        );
        assert_eq!(
            me_from(&json!({"sub": "p_2"})),
            Some(("p_2".into(), String::new()))
        );
        assert_eq!(me_from(&json!({"data": {}})), None);
    }
}
