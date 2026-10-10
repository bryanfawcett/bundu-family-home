//! What each shell says: the values for the Astro shells.
//!
//! Rust fills the shells and the signed-out first paint only (decision H2).
//! Signed-in dashboard data is fetched by the browser from the BFF's JSON
//! routes, so nothing here waits on a backend.

use crate::config::Config;
use crate::session::Session;
use mukoko_shell::Vars;

/// The shells this Worker fills, by asset path.
pub const HOME: &str = "/tpl/home.html";
pub const SIGNAGE: &str = "/tpl/signage.html";
pub const DASHBOARD: &str = "/tpl/dashboard.html";
pub const PORTFOLIO: &str = "/tpl/portfolio.html";
pub const WEATHER: &str = "/tpl/weather.html";

/// Values every page shares: the header's signed-in state.
fn base(cfg: &Config, session: Option<&Session>, path: &str) -> Vars {
    let mut v = Vars::new();
    v.insert("auth", if session.is_some() { "in" } else { "out" }.into());
    v.insert(
        "name",
        session
            .map(|s| {
                if s.name.is_empty() {
                    s.email.clone()
                } else {
                    s.name.clone()
                }
            })
            .unwrap_or_default(),
    );
    v.insert(
        "return_to",
        url::form_urlencoded::byte_serialize(path.as_bytes()).collect(),
    );
    v.insert("identity_url", cfg.identity_url.clone());
    v.insert("canonical", format!("{}{path}", cfg.app_url));
    v
}

/// The greeting signed in, else `signed_out`: one rule for every page.
fn heading(v: &mut Vars, session: Option<&Session>, signed_out: &str) {
    let h = match session {
        Some(_) => format!("Mhoro, {}", v["name"]),
        None => signed_out.to_string(),
    };
    v.insert("heading", h);
}

/// `/`: the front door. Its one heading: the product signed out, the
/// greeting signed in.
pub fn home(cfg: &Config, session: Option<&Session>) -> Vars {
    let mut v = base(cfg, session, "/");
    heading(&mut v, session, "Mukoko Home");
    v
}

/// `/signage`: wall mode. The island script reads `refresh_seconds` from
/// a `data-*` attribute; the BFF routes are fixed paths in the shell.
pub fn signage(cfg: &Config, session: Option<&Session>) -> Vars {
    let mut v = base(cfg, session, "/signage");
    v.insert("refresh_seconds", cfg.wall_refresh_seconds.to_string());
    v
}

/// Up to two initials for the account chip, from the name or the email.
pub fn initials(name: &str) -> String {
    let s: String = name
        .split(|c: char| c.is_whitespace() || c == '@' || c == '.')
        .filter(|w| !w.is_empty())
        .take(2)
        .filter_map(|w| w.chars().next())
        .flat_map(char::to_uppercase)
        .collect();
    if s.is_empty() { "?".into() } else { s }
}

/// The app shell's pages (`/dashboard`, `/dashboard/weather`,
/// `/dashboard/portfolio`): the
/// greeting and the account chip.
pub fn app(cfg: &Config, session: Option<&Session>, path: &str) -> Vars {
    let mut v = base(cfg, session, path);
    heading(&mut v, session, "Your household");
    v.insert("initials", initials(&v["name"]));
    v.insert(
        "email",
        session.map(|s| s.email.clone()).unwrap_or_default(),
    );
    v
}

#[cfg(test)]
mod tests {
    use super::*;
    use mukoko_shell::fill;

    fn session(name: &str) -> Session {
        Session {
            uid: "user_01".into(),
            email: "tendai@example.com".into(),
            name: name.into(),
            access_token: "at".into(),
            refresh_token: "rt".into(),
            access_exp: 1,
            exp: 2,
        }
    }

    fn cfg() -> Config {
        Config::new("https://home.mukoko.com")
    }

    #[test]
    fn signed_out() {
        let v = home(&cfg(), None);
        assert_eq!(v["auth"], "out");
        assert_eq!(v["name"], "");
        assert_eq!(v["canonical"], "https://home.mukoko.com/");
        assert_eq!(v["return_to"], "%2F");
        assert_eq!(v["heading"], "Mukoko Home");
    }

    #[test]
    fn signed_in_greets_by_name_or_email() {
        let v = home(&cfg(), Some(&session("Tendai")));
        assert_eq!(v["auth"], "in");
        assert_eq!(v["heading"], "Mhoro, Tendai");
        let v = home(&cfg(), Some(&session("")));
        assert_eq!(v["heading"], "Mhoro, tendai@example.com");
    }

    #[test]
    fn app_pages_greet_and_carry_initials() {
        let v = app(&cfg(), Some(&session("Tendai Moyo")), "/dashboard");
        assert_eq!(v["heading"], "Mhoro, Tendai Moyo");
        assert_eq!(v["initials"], "TM");
        assert_eq!(v["email"], "tendai@example.com");
        assert_eq!(v["return_to"], "%2Fdashboard");
        let v = app(&cfg(), None, "/dashboard/portfolio");
        assert_eq!(v["auth"], "out");
        assert_eq!(v["heading"], "Your household");
        assert_eq!(v["initials"], "?");
        assert_eq!(v["return_to"], "%2Fdashboard%2Fportfolio");
        assert_eq!(initials("tendai@example.com"), "TE");
        assert_eq!(initials("  "), "?");
    }

    #[test]
    fn wall_values_and_escaping() {
        let v = signage(
            &cfg().with_wall_refresh(Some("120")),
            Some(&session("<b>T</b>")),
        );
        assert_eq!(v["refresh_seconds"], "120");
        assert_eq!(v["return_to"], "%2Fsignage");
        assert_eq!(
            fill("<p data-r=\"{{refresh_seconds}}\">{{name}}</p>", &v),
            "<p data-r=\"120\">&lt;b&gt;T&lt;/b&gt;</p>"
        );
    }
}
