//! The Nyuchi internal API (api.nyuchi.com), called directly, server to
//! server (decision H3). Plain Rust; the fetches are in `entry`. The same
//! pattern as super-app-web's `api.rs`:
//!
//! - **Public reads** carry no credentials (the news list is public).
//! - **As the person**: the Worker trades the person's AuthKit access token
//!   for a person token (RFC 8693, `POST /v1/auth/token`) with this app's
//!   internal, identity-scoped key pair, then calls the API with
//!   `Authorization: Bearer <person token>`. The key pair never grants
//!   anything by itself. A first sign-in has no person yet: the exchange
//!   answers 404 `person_not_found`, the Worker calls
//!   `POST /v1/identity/persons/ensure` and exchanges once more.
//!
//! A failed exchange never signs anyone out and never fails the route: the
//! read falls back to the public one.

use serde::Deserialize;
use serde_json::{Value, json};

pub const ACCESS_TOKEN_TYPE: &str = "urn:ietf:params:oauth:token-type:access_token";
pub const TOKEN_EXCHANGE_GRANT: &str = "urn:ietf:params:oauth:grant-type:token-exchange";

/// The form body of the token exchange.
pub fn exchange_form(client_id: &str, client_secret: &str, subject_token: &str) -> String {
    url::form_urlencoded::Serializer::new(String::new())
        .append_pair("grant_type", TOKEN_EXCHANGE_GRANT)
        .append_pair("subject_token", subject_token)
        .append_pair("subject_token_type", ACCESS_TOKEN_TYPE)
        .append_pair("client_id", client_id)
        .append_pair("client_secret", client_secret)
        .finish()
}

/// The JSON body of `POST /v1/identity/persons/ensure`.
pub fn ensure_body(subject_token: &str) -> Value {
    json!({
        "subject_token": subject_token,
        "subject_token_type": ACCESS_TOKEN_TYPE,
    })
}

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
pub struct PersonToken {
    pub access_token: String,
    #[serde(default)]
    pub expires_in: u64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ExchangeError {
    /// No person yet for this sign-in: ensure one, then exchange again.
    PersonNotFound,
    /// The API judged the WorkOS session over (`invalid_grant`).
    SessionEnded,
    /// This app's key pair or the API's allow-list is wrong. Never the
    /// person's fault, so it never signs them out.
    Misconfigured(String),
    /// Busy, rate-limited or unreachable: try again later.
    Unavailable(String),
}

/// What a refused exchange (or ensure) means.
pub fn classify_exchange_failure(status: u16, body: &str) -> ExchangeError {
    let parsed: Value = serde_json::from_str(body).unwrap_or(Value::Null);
    let detail = parsed.get("detail").unwrap_or(&parsed);
    let code = detail.get("error").and_then(Value::as_str).unwrap_or("");
    match (status, code) {
        (404, _) | (_, "person_not_found") => ExchangeError::PersonNotFound,
        (_, "invalid_grant") => ExchangeError::SessionEnded,
        (429, _) | (500..=599, _) => ExchangeError::Unavailable(format!("HTTP {status}")),
        _ if code.is_empty() => ExchangeError::Misconfigured(format!("HTTP {status}")),
        _ => ExchangeError::Misconfigured(format!("HTTP {status}: {code}")),
    }
}

/// How long a person token may be cached: until a minute before either it
/// or the AuthKit token behind it expires. `0` means do not cache.
pub fn token_ttl(expires_in: u64, access_exp: u64, now: u64) -> u64 {
    expires_in
        .min(access_exp.saturating_sub(now))
        .saturating_sub(60)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_exchange_form() {
        let f = exchange_form("cid", "c&s", "tok");
        assert!(f.contains("grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Atoken-exchange"));
        assert!(f.contains("subject_token=tok"));
        assert!(f.contains("client_secret=c%26s"), "escaped");
        assert_eq!(ensure_body("tok")["subject_token"], "tok");
    }

    #[test]
    fn failures() {
        use ExchangeError::*;
        assert_eq!(classify_exchange_failure(404, ""), PersonNotFound);
        assert_eq!(
            classify_exchange_failure(400, r#"{"detail":{"error":"person_not_found"}}"#),
            PersonNotFound
        );
        assert_eq!(
            classify_exchange_failure(400, r#"{"error":"invalid_grant"}"#),
            SessionEnded
        );
        assert_eq!(
            classify_exchange_failure(503, ""),
            Unavailable("HTTP 503".into())
        );
        assert_eq!(
            classify_exchange_failure(429, ""),
            Unavailable("HTTP 429".into())
        );
        assert_eq!(
            classify_exchange_failure(401, r#"{"error":"invalid_client"}"#),
            Misconfigured("HTTP 401: invalid_client".into())
        );
    }

    #[test]
    fn ttl() {
        assert_eq!(token_ttl(900, 10_000, 9_000), 840);
        assert_eq!(token_ttl(900, 9_100, 9_000), 40);
        assert_eq!(token_ttl(30, 99_999, 0), 0);
        assert_eq!(
            token_ttl(900, 8_000, 9_000),
            0,
            "an expired session is never cached"
        );
    }
}
