//! The Worker's secrets, from Cloudflare Secrets Store bindings
//! (`secrets_store_secrets` in `wrangler.jsonc`), never per-Worker secrets
//! (owner, 2026-10-08: "Workers allows for us to use the secret store and
//! link workers together").
//!
//! Each binding names one secret in the account's store. The values are
//! set by the owner in the store (`wrangler secrets-store secret create
//! <store-id> --name <secret_name> --scopes workers`), never in git, argv or
//! CI. A missing or blank secret reads as absent: sign-in then answers 503
//! and news reads stay public, so the app degrades instead of failing.
//!
//! The lookup is a closure, so the tests pass a map; `entry` passes the
//! store bindings.

/// One Secrets Store binding: the name the code reads, and the secret's
/// name in the store.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Binding {
    pub binding: &'static str,
    pub secret_name: &'static str,
}

/// The WorkOS secret key, for the sign-in code exchange and refresh.
pub const WORKOS_API_KEY: Binding = Binding {
    binding: "WORKOS_API_KEY",
    secret_name: "MUKOKO_HOME_WORKOS_API_KEY",
};
/// 32+ random bytes; seals the session cookie.
pub const SESSION_SECRET: Binding = Binding {
    binding: "SESSION_SECRET",
    secret_name: "MUKOKO_HOME_SESSION_SECRET",
};
/// This app's internal, identity-scoped Nyuchi API key pair, for the
/// RFC 8693 token exchange.
pub const NYUCHI_API_CLIENT_ID: Binding = Binding {
    binding: "NYUCHI_API_CLIENT_ID",
    secret_name: "MUKOKO_HOME_NYUCHI_API_CLIENT_ID",
};
pub const NYUCHI_API_CLIENT_SECRET: Binding = Binding {
    binding: "NYUCHI_API_CLIENT_SECRET",
    secret_name: "MUKOKO_HOME_NYUCHI_API_CLIENT_SECRET",
};

/// Every binding, in the order `wrangler.jsonc` lists them.
pub const ALL: [Binding; 4] = [
    WORKOS_API_KEY,
    SESSION_SECRET,
    NYUCHI_API_CLIENT_ID,
    NYUCHI_API_CLIENT_SECRET,
];

/// The secrets one request needs, read once.
#[derive(Clone, Default)]
pub struct Secrets {
    pub workos_api_key: Option<String>,
    pub session_secret: Option<String>,
    pub nyuchi_api_client_id: Option<String>,
    pub nyuchi_api_client_secret: Option<String>,
}

// Never print a value, even in a debug log.
impl std::fmt::Debug for Secrets {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let set = |v: &Option<String>| if v.is_some() { "set" } else { "absent" };
        f.debug_struct("Secrets")
            .field("workos_api_key", &set(&self.workos_api_key))
            .field("session_secret", &set(&self.session_secret))
            .field("nyuchi_api_client_id", &set(&self.nyuchi_api_client_id))
            .field(
                "nyuchi_api_client_secret",
                &set(&self.nyuchi_api_client_secret),
            )
            .finish()
    }
}

/// The app's Nyuchi API key pair.
pub struct ApiKey {
    pub id: String,
    pub secret: String,
}

impl Secrets {
    /// Build from a lookup by binding name. Blank values count as absent.
    pub fn from_lookup(mut get: impl FnMut(&Binding) -> Option<String>) -> Self {
        let mut read = |b: &Binding| get(b).filter(|v| !v.trim().is_empty());
        Secrets {
            workos_api_key: read(&WORKOS_API_KEY),
            session_secret: read(&SESSION_SECRET),
            nyuchi_api_client_id: read(&NYUCHI_API_CLIENT_ID),
            nyuchi_api_client_secret: read(&NYUCHI_API_CLIENT_SECRET),
        }
    }

    /// The key pair, only when both halves are set.
    pub fn api_key(&self) -> Option<ApiKey> {
        Some(ApiKey {
            id: self.nyuchi_api_client_id.clone()?,
            secret: self.nyuchi_api_client_secret.clone()?,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn mock(pairs: &[(&str, &str)]) -> Secrets {
        let m: HashMap<String, String> = pairs
            .iter()
            .map(|(k, v)| ((*k).to_string(), (*v).to_string()))
            .collect();
        Secrets::from_lookup(|b| m.get(b.binding).cloned())
    }

    #[test]
    fn reads_each_binding() {
        let s = mock(&[
            ("WORKOS_API_KEY", "sk_test_x"),
            ("SESSION_SECRET", "s3cret"),
            ("NYUCHI_API_CLIENT_ID", "id"),
            ("NYUCHI_API_CLIENT_SECRET", "sec"),
        ]);
        assert_eq!(s.workos_api_key.as_deref(), Some("sk_test_x"));
        assert_eq!(s.session_secret.as_deref(), Some("s3cret"));
        let k = s.api_key().unwrap();
        assert_eq!((k.id.as_str(), k.secret.as_str()), ("id", "sec"));
    }

    #[test]
    fn blank_or_missing_is_absent() {
        let s = mock(&[("WORKOS_API_KEY", "  "), ("NYUCHI_API_CLIENT_ID", "id")]);
        assert!(s.workos_api_key.is_none());
        assert!(s.session_secret.is_none());
        assert!(s.api_key().is_none(), "half a key pair is no key pair");
    }

    #[test]
    fn debug_never_shows_a_value() {
        let s = mock(&[("SESSION_SECRET", "do-not-print")]);
        let d = format!("{s:?}");
        assert!(!d.contains("do-not-print"));
        assert!(d.contains("session_secret: \"set\""));
    }

    #[test]
    fn names_are_distinct_and_prefixed() {
        for b in ALL {
            assert!(b.secret_name.starts_with("MUKOKO_HOME_"), "{b:?}");
            assert_eq!(b.secret_name, format!("MUKOKO_HOME_{}", b.binding));
        }
    }
}
