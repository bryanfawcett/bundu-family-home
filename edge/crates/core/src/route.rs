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
        assert_eq!(route("/tpl/home.html", ""), Route::Hidden);
        assert_eq!(route("/tpl", ""), Route::Hidden);
        assert_eq!(route("/_assets/x.css", ""), Route::Asset);
        assert_eq!(route("/favicon.svg", ""), Route::Asset);
        assert_eq!(route("/wall/x", ""), Route::Asset);
    }
}
