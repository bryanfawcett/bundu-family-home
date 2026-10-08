//! Which handler a request goes to. Pure, so the URL space is tested natively.

use crate::bff::Bff;

#[derive(Debug, PartialEq, Eq)]
pub enum Route {
    /// `/`: the household dashboard shell (signed-out first paint filled by
    /// Rust; the signed-in data comes from the BFF, decision H2).
    Home,
    /// `/wall`: wall mode, for a TV or tablet on the wall.
    Wall,
    Health,
    SignIn {
        return_to: Option<String>,
    },
    Callback,
    /// POST only.
    SignOut,
    /// A BFF JSON route under `/api/`.
    Api(Bff),
    /// Any other path under `/api/`: a JSON 404, never the HTML 404 page.
    ApiNotFound,
    /// The Astro shells are build inputs, never pages.
    Hidden,
    /// Anything else is a static asset (or the 404 page).
    Asset,
}

/// Which secrets a route reads from the Secrets Store.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SecretUse {
    /// None: static files, the shells' 404 and the public weather reads,
    /// which never wait on the store.
    None,
    /// The WorkOS key and the session secret: pages and sign-in.
    Session,
    /// Those and the Nyuchi API key pair: news (as the person) and health.
    All,
}

impl Route {
    pub fn secret_use(&self) -> SecretUse {
        match self {
            Route::Api(Bff::News) | Route::Health => SecretUse::All,
            Route::Api(_) | Route::ApiNotFound | Route::Hidden | Route::Asset => SecretUse::None,
            Route::Home | Route::Wall | Route::SignIn { .. } | Route::Callback | Route::SignOut => {
                SecretUse::Session
            }
        }
    }
}

fn query(q: &str, key: &str) -> Option<String> {
    url::form_urlencoded::parse(q.trim_start_matches('?').as_bytes())
        .find(|(k, _)| k == key)
        .map(|(_, v)| v.into_owned())
}

pub fn route(path: &str, q: &str) -> Route {
    match path {
        "/" => return Route::Home,
        "/wall" => return Route::Wall,
        "/health" => return Route::Health,
        "/sign-in" => {
            return Route::SignIn {
                return_to: query(q, "return_to"),
            };
        }
        "/auth/callback" => return Route::Callback,
        "/sign-out" => return Route::SignOut,
        _ => {}
    }
    if path == "/api" || path.starts_with("/api/") {
        return match Bff::from_path(path) {
            Some(b) => Route::Api(b),
            None => Route::ApiNotFound,
        };
    }
    if path.starts_with("/tpl/") || path == "/tpl" {
        return Route::Hidden;
    }
    Route::Asset
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn routes() {
        assert_eq!(route("/", ""), Route::Home);
        assert_eq!(route("/wall", ""), Route::Wall);
        assert_eq!(route("/health", ""), Route::Health);
        assert_eq!(
            route("/sign-in", "return_to=%2Fwall"),
            Route::SignIn {
                return_to: Some("/wall".into())
            }
        );
        assert_eq!(route("/sign-in", ""), Route::SignIn { return_to: None });
        assert_eq!(route("/auth/callback", "code=x"), Route::Callback);
        assert_eq!(route("/sign-out", ""), Route::SignOut);
        assert_eq!(route("/api/status", ""), Route::Api(Bff::Status));
        assert_eq!(route("/api", ""), Route::ApiNotFound);
        assert_eq!(route("/api/", ""), Route::ApiNotFound);
        assert_eq!(route("/api/status/x", ""), Route::ApiNotFound);
        assert_eq!(route("/api/weather", ""), Route::ApiNotFound);
        assert_eq!(
            route("/api/weather/current", "lat=1&lon=2"),
            Route::Api(Bff::WeatherCurrent)
        );
        assert_eq!(
            route("/api/weather/forecast", ""),
            Route::Api(Bff::WeatherForecast)
        );
        assert_eq!(
            route("/api/weather/air-quality", ""),
            Route::Api(Bff::AirQuality)
        );
        assert_eq!(route("/api/news", ""), Route::Api(Bff::News));
        assert_eq!(route("/tpl/home.html", ""), Route::Hidden);
        assert_eq!(route("/tpl", ""), Route::Hidden);
        assert_eq!(route("/_assets/x.css", ""), Route::Asset);
        assert_eq!(route("/favicon.svg", ""), Route::Asset);
        assert_eq!(route("/wall/x", ""), Route::Asset);
    }

    #[test]
    fn which_routes_read_secrets() {
        for p in ["/api/news", "/health"] {
            assert_eq!(route(p, "").secret_use(), SecretUse::All, "{p}");
        }
        for p in ["/", "/wall", "/sign-in", "/auth/callback", "/sign-out"] {
            assert_eq!(route(p, "").secret_use(), SecretUse::Session, "{p}");
        }
        for p in [
            "/api/status",
            "/api/weather/current",
            "/api/weather/forecast",
            "/api/weather/air-quality",
            "/api/nothing",
            "/tpl/home.html",
            "/_assets/x.js",
        ] {
            assert_eq!(route(p, "").secret_use(), SecretUse::None, "{p}");
        }
    }
}
