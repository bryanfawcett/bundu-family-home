//! The session cookie.
//!
//! The session is the WorkOS tokens plus the little the pages show (a first
//! name), sealed with AES-256-GCM under a key derived from the
//! `SESSION_SECRET` Worker secret. The browser holds it; the Worker keeps
//! nothing. The cookie is `__Host-`: this host only, `Secure`, `Path=/`,
//! and `HttpOnly`, `SameSite=Lax`. The same scheme as super-app-web's
//! session, under this app's own cookie name and key label, so a cookie
//! from one app never opens in the other.

use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

pub const COOKIE: &str = "__Host-mukoko_home_session";
/// How long a session lasts without the person coming back: 14 days. Each
/// refresh re-seals it, so an active session keeps going until WorkOS ends it.
pub const MAX_AGE: u64 = 14 * 24 * 60 * 60;
const VERSION: &str = "v1";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Session {
    /// The WorkOS user id.
    pub uid: String,
    pub email: String,
    /// What the pages greet the person by; may be empty.
    pub name: String,
    pub access_token: String,
    pub refresh_token: String,
    /// The access token's expiry (unix seconds).
    pub access_exp: u64,
    /// When the sealed session itself stops being accepted (unix seconds).
    pub exp: u64,
}

impl Session {
    pub fn access_expired(&self, now: u64) -> bool {
        // Refresh a minute early, so a token never expires mid-request.
        now + 60 >= self.access_exp
    }
}

pub struct Sealer {
    cipher: Aes256Gcm,
}

impl Sealer {
    /// `None` when the secret is too short to be one (under 32 bytes).
    pub fn new(secret: &str) -> Option<Self> {
        if secret.len() < 32 {
            return None;
        }
        let mut h = Sha256::new();
        h.update(b"mukoko-home/session/v1\0");
        h.update(secret.as_bytes());
        let key = h.finalize();
        Some(Sealer {
            cipher: Aes256Gcm::new_from_slice(&key).ok()?,
        })
    }

    /// `nonce` must be 12 fresh random bytes.
    pub fn seal(&self, s: &Session, nonce: [u8; 12]) -> String {
        let plain = serde_json::to_vec(s).expect("a session always serialises");
        let ct = self
            .cipher
            .encrypt(Nonce::from_slice(&nonce), plain.as_ref())
            .expect("AES-GCM encryption does not fail on a small input");
        let mut out = nonce.to_vec();
        out.extend(ct);
        format!("{VERSION}.{}", URL_SAFE_NO_PAD.encode(out))
    }

    /// The session, if the cookie is ours, intact and not past `exp`.
    pub fn open(&self, cookie: &str, now: u64) -> Option<Session> {
        let body = cookie.strip_prefix(VERSION)?.strip_prefix('.')?;
        let raw = URL_SAFE_NO_PAD.decode(body).ok()?;
        if raw.len() < 12 + 16 {
            return None;
        }
        let (nonce, ct) = raw.split_at(12);
        let plain = self.cipher.decrypt(Nonce::from_slice(nonce), ct).ok()?;
        let s: Session = serde_json::from_slice(&plain).ok()?;
        (now < s.exp).then_some(s)
    }
}

/// A `Set-Cookie` value for a host-only cookie.
pub fn set_cookie(name: &str, value: &str, max_age: u64) -> String {
    format!("{name}={value}; Path=/; Max-Age={max_age}; Secure; HttpOnly; SameSite=Lax")
}

/// A `Set-Cookie` value that deletes the cookie.
pub fn clear_cookie(name: &str) -> String {
    format!("{name}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax")
}

/// One cookie's value from a `Cookie` header.
pub fn read_cookie<'a>(header: &'a str, name: &str) -> Option<&'a str> {
    header.split(';').find_map(|part| {
        let (k, v) = part.trim().split_once('=')?;
        (k == name).then_some(v)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const SECRET: &str = "a-test-secret-that-is-long-enough-0123456789";

    /// 12 fresh random bytes, as `entry` passes to `seal`: never a constant.
    fn nonce() -> [u8; 12] {
        let mut n = [0u8; 12];
        getrandom::getrandom(&mut n).unwrap();
        n
    }

    fn session() -> Session {
        Session {
            uid: "user_01".into(),
            email: "tendai@example.com".into(),
            name: "Tendai".into(),
            access_token: "at".into(),
            refresh_token: "rt".into(),
            access_exp: 1_000,
            exp: 2_000,
        }
    }

    #[test]
    fn seal_and_open() {
        let s = Sealer::new(SECRET).unwrap();
        let c = s.seal(&session(), nonce());
        assert!(c.starts_with("v1."));
        assert!(!c.contains("tendai"));
        assert_eq!(s.open(&c, 1_500), Some(session()));
        // A fresh nonce each time: the same session never seals the same.
        assert_ne!(c, s.seal(&session(), nonce()));
        // Past the session's own expiry.
        assert_eq!(s.open(&c, 2_000), None);
    }

    #[test]
    fn refuses_tampering_and_other_keys() {
        let s = Sealer::new(SECRET).unwrap();
        let c = s.seal(&session(), nonce());
        let other = Sealer::new(&format!("{SECRET}x")).unwrap();
        assert_eq!(other.open(&c, 1), None);
        let mut bytes = c.into_bytes();
        let last = bytes.len() - 1;
        bytes[last] = if bytes[last] == b'A' { b'B' } else { b'A' };
        assert_eq!(s.open(&String::from_utf8(bytes).unwrap(), 1), None);
        assert_eq!(s.open("v1.", 1), None);
        assert_eq!(s.open("v2.abc", 1), None);
        assert_eq!(s.open("", 1), None);
    }

    #[test]
    fn short_secrets_are_refused() {
        assert!(Sealer::new("short").is_none());
    }

    #[test]
    fn access_expiry() {
        let s = session();
        assert!(!s.access_expired(900));
        assert!(s.access_expired(941));
    }

    #[test]
    fn cookies() {
        assert_eq!(
            read_cookie("a=1; __Host-mukoko_home_session=v1.xyz; b=2", COOKIE),
            Some("v1.xyz")
        );
        assert_eq!(read_cookie("a=1", COOKIE), None);
        let c = set_cookie(COOKIE, "v", 10);
        assert!(c.contains("Secure") && c.contains("HttpOnly") && c.contains("SameSite=Lax"));
        assert!(!c.contains("Domain"));
        assert!(clear_cookie(COOKIE).contains("Max-Age=0"));
    }
}
