//! Configuration, from Worker vars. Secrets are read in `entry` only.

/// How often wall mode re-reads its data, in seconds, unless
/// `WALL_REFRESH_SECONDS` says otherwise.
pub const WALL_REFRESH_SECONDS: u32 = 300;

#[derive(Debug, Clone)]
pub struct Config {
    /// This app's origin: `https://home.mukoko.com`.
    pub app_url: String,
    /// The WorkOS API. AuthKit itself (accounts.mukoko.com) is configured in
    /// WorkOS, so it is never named here.
    pub workos_api_url: String,
    /// The WorkOS client id (public).
    pub workos_client_id: String,
    /// Where people manage their Mukoko account.
    pub identity_url: String,
    /// The Nyuchi internal API, the only way to a person's records:
    /// `https://api.nyuchi.com`. Called directly, server to server, with
    /// this app's key pair (never through api.mukoko.com).
    pub nyuchi_api_url: String,
    /// Wall mode's refresh interval, in seconds (60 to 3600).
    pub wall_refresh_seconds: u32,
}

fn origin(s: &str) -> String {
    s.trim().trim_end_matches('/').to_string()
}

impl Config {
    pub fn new(app_url: &str) -> Self {
        Config {
            app_url: origin(app_url),
            workos_api_url: "https://api.workos.com".into(),
            workos_client_id: String::new(),
            identity_url: "https://identity.mukoko.com".into(),
            nyuchi_api_url: "https://api.nyuchi.com".into(),
            wall_refresh_seconds: WALL_REFRESH_SECONDS,
        }
    }

    /// Set the wall refresh from a var; out of range or unreadable keeps
    /// the default.
    pub fn with_wall_refresh(mut self, v: Option<&str>) -> Self {
        if let Some(n) = v.and_then(|v| v.trim().parse::<u32>().ok())
            && (60..=3600).contains(&n)
        {
            self.wall_refresh_seconds = n;
        }
        self
    }

    pub fn redirect_uri(&self) -> String {
        format!("{}/auth/callback", self.app_url)
    }

    /// Sign-in works only with a client id; the secret is checked in `entry`.
    pub fn auth_configured(&self) -> bool {
        !self.workos_client_id.trim().is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn origins_and_redirect() {
        let c = Config::new(" https://home.mukoko.com/ ");
        assert_eq!(c.app_url, "https://home.mukoko.com");
        assert_eq!(c.redirect_uri(), "https://home.mukoko.com/auth/callback");
        assert!(!c.auth_configured());
    }

    #[test]
    fn wall_refresh() {
        let c = Config::new("https://home.mukoko.com");
        assert_eq!(c.wall_refresh_seconds, WALL_REFRESH_SECONDS);
        assert_eq!(
            c.clone()
                .with_wall_refresh(Some("120"))
                .wall_refresh_seconds,
            120
        );
        for bad in ["5", "99999", "x", ""] {
            assert_eq!(
                c.clone().with_wall_refresh(Some(bad)).wall_refresh_seconds,
                WALL_REFRESH_SECONDS,
                "{bad:?}"
            );
        }
        assert_eq!(
            c.with_wall_refresh(None).wall_refresh_seconds,
            WALL_REFRESH_SECONDS
        );
    }
}
