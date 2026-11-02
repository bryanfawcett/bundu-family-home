//! The OAuth 2.0 Device Authorization Grant (RFC 8628), from the device's
//! side: what the Worker sends id-worker, and what its answers mean.
//!
//! id-worker (`POST /oauth/device_authorization`, `POST /oauth/token`) is the
//! front door; the Nyuchi API holds the pairing and mints the device token.
//! The Worker polls on the display's behalf: the page asks `/api/pair/poll`,
//! and the `device_code` never leaves the sealed pairing cookie.

use serde::{Deserialize, Serialize};
use serde_json::Value;

pub const DEVICE_CODE_GRANT: &str = "urn:ietf:params:oauth:grant-type:device_code";
/// RFC 8628 §3.2: the default polling interval when the server names none.
pub const DEFAULT_INTERVAL: u64 = 5;
/// RFC 8628 §3.5: `slow_down` adds 5 seconds to the interval, for good.
pub const SLOW_DOWN_STEP: u64 = 5;
/// No interval longer than a minute: a display should not look stuck.
pub const MAX_INTERVAL: u64 = 60;
/// The user-code alphabet (design §3): no vowels, no 0/O/1/I. The design's
/// own example (`KTQB-4RMX`) carries a digit, so the digits 2-9 are accepted
/// too: a code outside what the API mints simply is not found.
pub const USER_CODE_ALPHABET: &str = "BCDFGHJKLMNPQRSTVWXZ23456789";
pub const USER_CODE_LEN: usize = 8;

/// Which surface is pairing: one client id each.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum FormFactor {
    Display,
    Desktop,
}

impl FormFactor {
    pub fn parse(s: &str) -> FormFactor {
        if s.eq_ignore_ascii_case("desktop") {
            FormFactor::Desktop
        } else {
            FormFactor::Display
        }
    }
    pub fn client_id(self) -> &'static str {
        match self {
            FormFactor::Display => "mukoko-home",
            FormFactor::Desktop => "mukoko-desktop",
        }
    }
    pub fn as_str(self) -> &'static str {
        match self {
            FormFactor::Display => "display",
            FormFactor::Desktop => "desktop",
        }
    }
}

/// What the device says about itself, derived from its User-Agent. Coarse
/// on purpose: a browser family and an OS name, never the raw string.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DeviceMeta {
    pub form_factor: FormFactor,
    pub platform: &'static str,
    pub os_name: Option<&'static str>,
    pub app_version: &'static str,
}

pub fn device_meta(form_factor: FormFactor, user_agent: &str) -> DeviceMeta {
    let ua = user_agent.to_ascii_lowercase();
    // Order matters: Edge and Chrome both say "safari"; Chrome says "chrome".
    let platform = if ua.contains("firefox/") {
        "web_firefox"
    } else if ua.contains("edg/")
        || ua.contains("chrome/")
        || ua.contains("crios/")
        || ua.contains("chromium/")
    {
        "web_chrome"
    } else if ua.contains("safari/") {
        "web_safari"
    } else {
        "web_other"
    };
    let os_name = if ua.contains("android") {
        Some("Android")
    } else if ua.contains("iphone") || ua.contains("ipad") {
        Some("iOS")
    } else if ua.contains("cros") {
        Some("ChromeOS")
    } else if ua.contains("tizen") {
        Some("Tizen")
    } else if ua.contains("web0s") || ua.contains("webos") {
        Some("webOS")
    } else if ua.contains("windows") {
        Some("Windows")
    } else if ua.contains("mac os x") || ua.contains("macintosh") {
        Some("macOS")
    } else if ua.contains("linux") {
        Some("Linux")
    } else {
        None
    };
    DeviceMeta {
        form_factor,
        platform,
        os_name,
        app_version: env!("CARGO_PKG_VERSION"),
    }
}

/// `POST /oauth/device_authorization`, form-encoded (RFC 8628 §3.1), with
/// the flat device metadata id-worker accepts.
pub fn authorization_form(meta: &DeviceMeta) -> String {
    let mut f = url::form_urlencoded::Serializer::new(String::new());
    f.append_pair("client_id", meta.form_factor.client_id())
        .append_pair("form_factor", meta.form_factor.as_str())
        .append_pair("platform", meta.platform)
        .append_pair("app_version", meta.app_version);
    if let Some(os) = meta.os_name {
        f.append_pair("os_name", os);
    }
    f.finish()
}

/// RFC 8628 §3.2.
#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
pub struct Authorization {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    #[serde(default)]
    pub verification_uri_complete: Option<String>,
    pub expires_in: u64,
    #[serde(default)]
    pub interval: Option<u64>,
}

/// The pairing in progress, sealed into the pairing cookie.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct PairState {
    pub device_code: String,
    pub form_factor: FormFactor,
    /// Seconds between polls (grows on `slow_down`).
    pub interval: u64,
    /// Unix seconds: the codes stop working.
    pub expires_at: u64,
    /// Unix seconds: the earliest the Worker will ask id-worker again.
    pub next_poll_at: u64,
}

impl PairState {
    pub fn new(a: &Authorization, form_factor: FormFactor, now: u64) -> PairState {
        let interval = a
            .interval
            .unwrap_or(DEFAULT_INTERVAL)
            .clamp(1, MAX_INTERVAL);
        PairState {
            device_code: a.device_code.clone(),
            form_factor,
            interval,
            expires_at: now + a.expires_in,
            next_poll_at: now + interval,
        }
    }

    /// Too soon to ask id-worker again: answer "pending" without calling it,
    /// so a page polling too fast can never earn a `slow_down` upstream.
    pub fn too_soon(&self, now: u64) -> bool {
        now < self.next_poll_at
    }

    pub fn expired(&self, now: u64) -> bool {
        now >= self.expires_at
    }

    /// Record a poll's outcome: the next poll waits `interval`, and
    /// `slow_down` grows the interval for good (RFC 8628 §3.5).
    pub fn after_poll(&mut self, outcome: &PollOutcome, now: u64) {
        match outcome {
            PollOutcome::SlowDown => {
                self.interval = (self.interval + SLOW_DOWN_STEP).min(MAX_INTERVAL);
            }
            // An unavailable upstream: back off one extra interval.
            PollOutcome::Unavailable => {
                self.next_poll_at = now + self.interval * 2;
                return;
            }
            _ => {}
        }
        self.next_poll_at = now + self.interval;
    }

    pub fn poll_form(&self) -> String {
        url::form_urlencoded::Serializer::new(String::new())
            .append_pair("grant_type", DEVICE_CODE_GRANT)
            .append_pair("device_code", &self.device_code)
            .append_pair("client_id", self.form_factor.client_id())
            .finish()
    }
}

/// RFC 6749 §6 refresh, as id-worker serves it for devices.
pub fn refresh_form(form_factor: FormFactor, refresh_token: &str) -> String {
    url::form_urlencoded::Serializer::new(String::new())
        .append_pair("grant_type", "refresh_token")
        .append_pair("refresh_token", refresh_token)
        .append_pair("client_id", form_factor.client_id())
        .finish()
}

/// A successful token answer (RFC 6749 §5.1).
#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
pub struct TokenSet {
    pub access_token: String,
    #[serde(default)]
    pub refresh_token: Option<String>,
    #[serde(default)]
    pub expires_in: Option<u64>,
}

impl TokenSet {
    /// When the access token stops working: `expires_in`, else its `exp`
    /// claim, else a conservative five minutes.
    pub fn access_exp(&self, now: u64) -> u64 {
        if let Some(s) = self.expires_in {
            return now + s;
        }
        crate::person::jwt_claims(&self.access_token)
            .and_then(|c| c.exp)
            .unwrap_or(now + 300)
    }
}

/// The OAuth error code in an answer, wherever the server put it.
pub fn error_code(body: &Value) -> Option<&str> {
    body.get("error").and_then(Value::as_str).or_else(|| {
        body.get("detail")
            .and_then(|d| d.get("error"))
            .and_then(Value::as_str)
    })
}

/// What one poll of the token endpoint means (RFC 8628 §3.5).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PollOutcome {
    Approved(TokenSet),
    Pending,
    SlowDown,
    Denied,
    Expired,
    /// id-worker or the API cannot answer right now (5xx, 429, network).
    Unavailable,
    /// Anything else: the pairing cannot continue.
    Failed(String),
}

pub fn classify_poll(status: u16, body: &Value) -> PollOutcome {
    if (200..300).contains(&status) {
        return match serde_json::from_value::<TokenSet>(body.clone()) {
            Ok(t) if t.refresh_token.is_some() => PollOutcome::Approved(t),
            Ok(_) => PollOutcome::Failed("no refresh token in the answer".into()),
            Err(_) => PollOutcome::Unavailable,
        };
    }
    match error_code(body) {
        Some("authorization_pending") => PollOutcome::Pending,
        Some("slow_down") => PollOutcome::SlowDown,
        Some("access_denied") => PollOutcome::Denied,
        Some("expired_token") => PollOutcome::Expired,
        Some("temporarily_unavailable") => PollOutcome::Unavailable,
        _ if status >= 500 || status == 429 => PollOutcome::Unavailable,
        Some(other) => PollOutcome::Failed(other.to_string()),
        None => PollOutcome::Failed(format!("HTTP {status}")),
    }
}

/// What a refresh means for the device.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RefreshOutcome {
    Fresh(TokenSet),
    /// Revoked, replayed or expired: the device must pair again.
    Revoked,
    /// Try again later; the device stays paired.
    Unavailable,
}

pub fn classify_refresh(status: u16, body: &Value) -> RefreshOutcome {
    if (200..300).contains(&status) {
        return match serde_json::from_value::<TokenSet>(body.clone()) {
            Ok(t) => RefreshOutcome::Fresh(t),
            Err(_) => RefreshOutcome::Unavailable,
        };
    }
    match (status, error_code(body)) {
        (_, Some("invalid_grant" | "invalid_client" | "unauthorized_client" | "access_denied")) => {
            RefreshOutcome::Revoked
        }
        (400 | 401, None) => RefreshOutcome::Revoked,
        _ => RefreshOutcome::Unavailable,
    }
}

/// `KTQB4RMX` → `KTQB-4RMX`, the way the code is read aloud.
pub fn display_user_code(code: &str) -> String {
    let c: String = code.chars().filter(|c| c.is_ascii_alphanumeric()).collect();
    if c.len() == USER_CODE_LEN {
        format!("{}-{}", &c[..4], &c[4..])
    } else {
        code.to_string()
    }
}

/// A code a person typed or scanned, normalised: upper case, separators
/// dropped. `None` unless it is 8 characters of the code alphabet.
pub fn normalize_user_code(input: &str) -> Option<String> {
    let c: String = input
        .chars()
        .filter(|c| !matches!(c, '-' | ' ' | '\u{2010}'..='\u{2015}'))
        .map(|c| c.to_ascii_uppercase())
        .collect();
    (c.len() == USER_CODE_LEN && c.chars().all(|ch| USER_CODE_ALPHABET.contains(ch))).then_some(c)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const TV_UA: &str = "Mozilla/5.0 (Linux; Android 12; BRAVIA 4K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

    fn auth() -> Authorization {
        serde_json::from_value(json!({
            "device_code": "dc-secret",
            "user_code": "KTQB4RMX",
            "verification_uri": "https://home.mukoko.com/link",
            "verification_uri_complete": "https://home.mukoko.com/link?code=KTQB4RMX",
            "expires_in": 600,
            "interval": 5
        }))
        .unwrap()
    }

    #[test]
    fn meta_from_user_agents() {
        let m = device_meta(FormFactor::Display, TV_UA);
        assert_eq!(m.platform, "web_chrome");
        assert_eq!(m.os_name, Some("Android"));
        let m = device_meta(
            FormFactor::Desktop,
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
        );
        assert_eq!((m.platform, m.os_name), ("web_safari", Some("macOS")));
        let m = device_meta(
            FormFactor::Display,
            "Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0",
        );
        assert_eq!((m.platform, m.os_name), ("web_firefox", Some("Linux")));
        assert_eq!(device_meta(FormFactor::Display, "").platform, "web_other");
    }

    #[test]
    fn authorization_form_is_rfc8628() {
        let f = authorization_form(&device_meta(FormFactor::Desktop, TV_UA));
        let pairs: Vec<(String, String)> = url::form_urlencoded::parse(f.as_bytes())
            .into_owned()
            .collect();
        assert!(pairs.contains(&("client_id".into(), "mukoko-desktop".into())));
        assert!(pairs.contains(&("form_factor".into(), "desktop".into())));
        assert!(pairs.contains(&("os_name".into(), "Android".into())));
        assert!(!f.contains("BRAVIA"), "the raw User-Agent is never sent");
    }

    #[test]
    fn polling_honours_interval_and_slow_down() {
        let mut s = PairState::new(&auth(), FormFactor::Display, 1_000);
        assert_eq!(s.interval, 5);
        assert!(s.too_soon(1_004));
        assert!(!s.too_soon(1_005));
        s.after_poll(&PollOutcome::Pending, 1_005);
        assert_eq!((s.interval, s.next_poll_at), (5, 1_010));
        s.after_poll(&PollOutcome::SlowDown, 1_010);
        assert_eq!((s.interval, s.next_poll_at), (10, 1_020));
        s.after_poll(&PollOutcome::Unavailable, 1_020);
        assert_eq!((s.interval, s.next_poll_at), (10, 1_040));
        for _ in 0..20 {
            s.after_poll(&PollOutcome::SlowDown, 1_040);
        }
        assert_eq!(s.interval, MAX_INTERVAL);
        assert!(!s.expired(1_599));
        assert!(s.expired(1_600));
        let f = s.poll_form();
        assert!(f.contains("grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Adevice_code"));
        assert!(f.contains("client_id=mukoko-home"));
    }

    #[test]
    fn default_interval() {
        let mut a = auth();
        a.interval = None;
        assert_eq!(
            PairState::new(&a, FormFactor::Display, 0).interval,
            DEFAULT_INTERVAL
        );
    }

    #[test]
    fn poll_answers() {
        let ok = json!({"access_token": "at", "refresh_token": "rt", "token_type": "Bearer", "expires_in": 900});
        assert!(
            matches!(classify_poll(200, &ok), PollOutcome::Approved(t) if t.refresh_token.as_deref() == Some("rt"))
        );
        assert!(matches!(
            classify_poll(200, &json!({"access_token": "at"})),
            PollOutcome::Failed(_)
        ));
        assert_eq!(
            classify_poll(400, &json!({"error": "authorization_pending"})),
            PollOutcome::Pending
        );
        assert_eq!(
            classify_poll(400, &json!({"error": "slow_down"})),
            PollOutcome::SlowDown
        );
        assert_eq!(
            classify_poll(400, &json!({"error": "access_denied"})),
            PollOutcome::Denied
        );
        assert_eq!(
            classify_poll(400, &json!({"error": "expired_token"})),
            PollOutcome::Expired
        );
        assert_eq!(
            classify_poll(503, &json!({"error": "temporarily_unavailable"})),
            PollOutcome::Unavailable
        );
        assert_eq!(classify_poll(502, &json!({})), PollOutcome::Unavailable);
        assert_eq!(
            classify_poll(429, &json!({"error": "rate_limited"})),
            PollOutcome::Unavailable
        );
        assert_eq!(
            classify_poll(400, &json!({"detail": {"error": "slow_down"}})),
            PollOutcome::SlowDown
        );
        assert_eq!(
            classify_poll(401, &json!({"error": "invalid_client"})),
            PollOutcome::Failed("invalid_client".into())
        );
    }

    #[test]
    fn refresh_answers() {
        let ok = json!({"access_token": "at2", "refresh_token": "rt2", "expires_in": 900});
        assert!(matches!(
            classify_refresh(200, &ok),
            RefreshOutcome::Fresh(_)
        ));
        assert_eq!(
            classify_refresh(400, &json!({"error": "invalid_grant"})),
            RefreshOutcome::Revoked
        );
        assert_eq!(classify_refresh(401, &json!({})), RefreshOutcome::Revoked);
        assert_eq!(
            classify_refresh(503, &json!({"error": "temporarily_unavailable"})),
            RefreshOutcome::Unavailable
        );
        assert_eq!(
            classify_refresh(429, &json!({"error": "rate_limited"})),
            RefreshOutcome::Unavailable
        );
        assert_eq!(
            classify_refresh(500, &json!({"error": "server_error"})),
            RefreshOutcome::Unavailable
        );
    }

    #[test]
    fn token_expiry() {
        let t = TokenSet {
            access_token: "x".into(),
            refresh_token: None,
            expires_in: Some(900),
        };
        assert_eq!(t.access_exp(100), 1_000);
        let t = TokenSet {
            expires_in: None,
            ..t
        };
        assert_eq!(t.access_exp(100), 400);
    }

    #[test]
    fn user_codes() {
        assert_eq!(display_user_code("KTQB4RMX"), "KTQB-4RMX");
        assert_eq!(
            normalize_user_code("ktqb-4rmx").as_deref(),
            Some("KTQB4RMX")
        );
        assert_eq!(normalize_user_code("KTQB-0RMX"), None, "no zero");
        assert_eq!(
            normalize_user_code("ktqb-hrmx").as_deref(),
            Some("KTQBHRMX")
        );
        assert_eq!(
            normalize_user_code(" KTQB HRMX ").as_deref(),
            Some("KTQBHRMX")
        );
        assert_eq!(normalize_user_code("KTQBHRM"), None);
        assert_eq!(normalize_user_code("KTQBHRMA"), None, "no vowels");
        assert_eq!(normalize_user_code("../../x"), None);
    }
}
