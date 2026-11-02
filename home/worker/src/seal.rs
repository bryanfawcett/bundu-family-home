//! Sealed values: AES-256-GCM under a key derived from the `HOME_COOKIE_KEY`
//! secret (Cloudflare Secrets Store).
//!
//! Every sealed value names its purpose (the cookie it belongs in) as the
//! additional authenticated data, so a value sealed for one cookie cannot be
//! replayed in another. Each value carries its own expiry, checked on open.

use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde::Serialize;
use serde::de::DeserializeOwned;
use sha2::{Digest, Sha256};

const VERSION: &str = "v1";
/// The key secret must be at least this many bytes.
pub const MIN_SECRET_LEN: usize = 32;

pub struct Sealer {
    cipher: Aes256Gcm,
}

/// What every sealed value carries besides its payload.
#[derive(Serialize, serde::Deserialize)]
struct Envelope<T> {
    /// Unix seconds after which the value is refused.
    exp: u64,
    v: T,
}

impl Sealer {
    /// `None` when the secret is too short to be one.
    pub fn new(secret: &str) -> Option<Self> {
        if secret.len() < MIN_SECRET_LEN {
            return None;
        }
        let mut h = Sha256::new();
        h.update(b"mukoko-home/cookie/v1\0");
        h.update(secret.as_bytes());
        let key = h.finalize();
        Some(Sealer {
            cipher: Aes256Gcm::new_from_slice(&key).ok()?,
        })
    }

    /// Seal `value` for `purpose`, valid until `exp` (unix seconds).
    /// `nonce` must be 12 fresh random bytes.
    pub fn seal<T: Serialize>(
        &self,
        purpose: &str,
        value: &T,
        exp: u64,
        nonce: [u8; 12],
    ) -> String {
        let plain = serde_json::to_vec(&Envelope { exp, v: value })
            .expect("a sealed value always serialises");
        let ct = self
            .cipher
            .encrypt(
                Nonce::from_slice(&nonce),
                Payload {
                    msg: &plain,
                    aad: purpose.as_bytes(),
                },
            )
            .expect("AES-GCM encryption does not fail on a small input");
        let mut out = nonce.to_vec();
        out.extend(ct);
        format!("{VERSION}.{}", URL_SAFE_NO_PAD.encode(out))
    }

    /// The value, if it was sealed by this key for this purpose, is intact
    /// and has not expired.
    pub fn open<T: DeserializeOwned>(&self, purpose: &str, sealed: &str, now: u64) -> Option<T> {
        let body = sealed.strip_prefix(VERSION)?.strip_prefix('.')?;
        let raw = URL_SAFE_NO_PAD.decode(body).ok()?;
        if raw.len() < 12 + 16 {
            return None;
        }
        let (nonce, ct) = raw.split_at(12);
        let plain = self
            .cipher
            .decrypt(
                Nonce::from_slice(nonce),
                Payload {
                    msg: ct,
                    aad: purpose.as_bytes(),
                },
            )
            .ok()?;
        let env: Envelope<T> = serde_json::from_slice(&plain).ok()?;
        (now < env.exp).then_some(env.v)
    }
}

/// Lowercase hex of SHA-256: cache keys derived from a token, never the
/// token itself.
pub fn sha256_hex(input: &str) -> String {
    Sha256::digest(input.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;

    const SECRET: &str = "a-test-secret-that-is-long-enough-0123456789";

    #[derive(Debug, Serialize, Deserialize, PartialEq)]
    struct V {
        rt: String,
    }

    fn v() -> V {
        V {
            rt: "refresh-token-value".into(),
        }
    }

    #[test]
    fn round_trip() {
        let s = Sealer::new(SECRET).unwrap();
        let c = s.seal("device", &v(), 2_000, [7; 12]);
        assert!(c.starts_with("v1."));
        assert!(!c.contains("refresh"));
        assert_eq!(s.open::<V>("device", &c, 1_999), Some(v()));
        assert_eq!(s.open::<V>("device", &c, 2_000), None, "expired");
    }

    #[test]
    fn bound_to_purpose_and_key() {
        let s = Sealer::new(SECRET).unwrap();
        let c = s.seal("device", &v(), 2_000, [7; 12]);
        assert_eq!(s.open::<V>("person", &c, 1), None, "another cookie");
        let other = Sealer::new(&format!("{SECRET}x")).unwrap();
        assert_eq!(other.open::<V>("device", &c, 1), None, "another key");
    }

    #[test]
    fn refuses_tampering() {
        let s = Sealer::new(SECRET).unwrap();
        let c = s.seal("device", &v(), 2_000, [7; 12]);
        let mut b = c.into_bytes();
        let last = b.len() - 1;
        b[last] = if b[last] == b'A' { b'B' } else { b'A' };
        assert_eq!(
            s.open::<V>("device", &String::from_utf8(b).unwrap(), 1),
            None
        );
        assert_eq!(s.open::<V>("device", "v1.", 1), None);
        assert_eq!(s.open::<V>("device", "v2.abc", 1), None);
        assert_eq!(s.open::<V>("device", "", 1), None);
    }

    #[test]
    fn short_secrets_are_refused() {
        assert!(Sealer::new("short").is_none());
    }

    #[test]
    fn hashes() {
        assert_eq!(
            sha256_hex("abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }
}
