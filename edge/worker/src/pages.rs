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
pub const WALL: &str = "/tpl/wall.html";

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

/// `/`: the household dashboard. Its one heading: the product signed out,
/// the greeting signed in.
pub fn home(cfg: &Config, session: Option<&Session>) -> Vars {
    let mut v = base(cfg, session, "/");
    let heading = match session {
        Some(_) => format!("Mhoro, {}", v["name"]),
        None => "Mukoko Home".to_string(),
    };
    v.insert("heading", heading);
    v
}

/// `/wall`: wall mode. The island script reads `refresh_seconds` from a
/// `data-*` attribute; the BFF routes are fixed paths in the shell.
pub fn wall(cfg: &Config, session: Option<&Session>) -> Vars {
    let mut v = base(cfg, session, "/wall");
    v.insert("refresh_seconds", cfg.wall_refresh_seconds.to_string());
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
    fn wall_values_and_escaping() {
        let v = wall(
            &cfg().with_wall_refresh(Some("120")),
            Some(&session("<b>T</b>")),
        );
        assert_eq!(v["refresh_seconds"], "120");
        assert_eq!(v["return_to"], "%2Fwall");
        assert_eq!(
            fill("<p data-r=\"{{refresh_seconds}}\">{{name}}</p>", &v),
            "<p data-r=\"120\">&lt;b&gt;T&lt;/b&gt;</p>"
        );
    }
}
