//! Configuration, from Worker vars. Secrets come from the Cloudflare Secrets
//! Store and are read in `entry` only.

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Config {
    /// The Nyuchi API: every record goes through it. `https://api.nyuchi.com`.
    pub nyuchi_api_url: String,
    /// The identity edge that serves RFC 8628: `https://id-worker.mukoko.com`.
    pub id_worker_url: String,
    /// Where a person approves a device. Empty: this Worker's own `/link`
    /// (so a workers.dev preview sends phones to itself).
    pub verification_url: String,
    /// The "Sign in with Nyuchi" app id (`nya_...`, public, no secret) whose
    /// registered origins the Nyuchi API checks `return_to` against.
    pub signin_client_id: String,
}

impl Default for Config {
    fn default() -> Self {
        Config {
            nyuchi_api_url: "https://api.nyuchi.com".into(),
            id_worker_url: "https://id-worker.mukoko.com".into(),
            verification_url: String::new(),
            signin_client_id: String::new(),
        }
    }
}

fn origin(s: &str) -> String {
    s.trim().trim_end_matches('/').to_string()
}

impl Config {
    /// Build from a lookup of vars; an unset or blank var keeps the default.
    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Self {
        let mut c = Config::default();
        let get = |k: &str| {
            lookup(k)
                .map(|v| v.trim().to_string())
                .filter(|v| !v.is_empty())
        };
        if let Some(v) = get("NYUCHI_API_URL") {
            c.nyuchi_api_url = origin(&v);
        }
        if let Some(v) = get("ID_WORKER_URL") {
            c.id_worker_url = origin(&v);
        }
        if let Some(v) = get("VERIFICATION_URL") {
            c.verification_url = v.trim_end_matches('/').to_string();
        }
        if let Some(v) = get("SIGNIN_CLIENT_ID") {
            c.signin_client_id = v;
        }
        c
    }

    /// The verification URL shown on the display, for a request on `origin`.
    pub fn verification_uri(&self, request_origin: &str) -> String {
        if self.verification_url.is_empty() {
            format!("{}/link", origin(request_origin))
        } else {
            self.verification_url.clone()
        }
    }

    pub fn signin_configured(&self) -> bool {
        !self.signin_client_id.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_and_overrides() {
        let c = Config::from_lookup(|_| None);
        assert_eq!(c, Config::default());
        assert!(!c.signin_configured());
        let c = Config::from_lookup(|k| match k {
            "NYUCHI_API_URL" => Some("http://127.0.0.1:9999/ ".into()),
            "ID_WORKER_URL" => Some("  ".into()),
            "SIGNIN_CLIENT_ID" => Some("nya_1".into()),
            _ => None,
        });
        assert_eq!(c.nyuchi_api_url, "http://127.0.0.1:9999");
        assert_eq!(c.id_worker_url, "https://id-worker.mukoko.com");
        assert!(c.signin_configured());
    }

    #[test]
    fn verification_uri() {
        let c = Config::default();
        assert_eq!(
            c.verification_uri("https://mukoko-home.x.workers.dev"),
            "https://mukoko-home.x.workers.dev/link"
        );
        let c = Config::from_lookup(|k| {
            (k == "VERIFICATION_URL").then(|| "https://mukoko.com/link/".into())
        });
        assert_eq!(
            c.verification_uri("https://other"),
            "https://mukoko.com/link"
        );
    }
}
