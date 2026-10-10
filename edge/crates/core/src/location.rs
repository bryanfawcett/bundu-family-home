//! Where the widgets are for (mukoko-home#30, row 7: no IP lookup service,
//! the request's own `cf` geolocation).
//!
//! In order: `?lat=&lon=` on the BFF call (a wall device that knows where
//! it is, or a test); the request's `cf` coordinates; Harare, the default
//! point the weather backend itself uses.

/// The weather backend's default point (Harare) when none is known.
pub const DEFAULT_POINT: (f64, f64) = (-17.83, 31.05);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PointSource {
    /// `?lat=&lon=` on the request.
    Query,
    /// The request's `cf` geolocation.
    Request,
    /// Nothing known: the default point.
    Default,
}

impl PointSource {
    pub fn as_str(self) -> &'static str {
        match self {
            PointSource::Query => "query",
            PointSource::Request => "request",
            PointSource::Default => "default",
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Point {
    pub lat: f64,
    pub lon: f64,
    pub source: PointSource,
    /// The request's city, when the point is the request's own.
    pub city: Option<String>,
    /// The request's country (ISO 3166-1 alpha-2), when the point is the
    /// request's own.
    pub country: Option<String>,
}

/// An ISO 3166-1 alpha-2 code, upper-cased, or nothing. Cloudflare sends
/// `XX` and `T1` (Tor) for unknown countries: neither is a place.
pub fn country_code(raw: Option<&str>) -> Option<String> {
    let c = raw?.trim().to_ascii_uppercase();
    (c.len() == 2 && c.bytes().all(|b| b.is_ascii_uppercase()) && c != "XX").then_some(c)
}

/// Coordinates rounded to two places (about 1 km): enough for weather, and
/// it keeps a person's exact position out of upstream logs and caches.
fn round2(x: f64) -> f64 {
    (x * 100.0).round() / 100.0
}

fn valid(lat: f64, lon: f64) -> bool {
    lat.is_finite()
        && lon.is_finite()
        && (-90.0..=90.0).contains(&lat)
        && (-180.0..=180.0).contains(&lon)
}

/// Why a `?lat=&lon=` pair was refused.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BadPoint(pub &'static str);

/// The point for a BFF call. `query` is the request's query string; `cf`
/// is the request's coordinates and city, if it has them.
pub fn resolve(
    query: &str,
    cf: Option<(f64, f64)>,
    city: Option<String>,
) -> Result<Point, BadPoint> {
    resolve_in(query, cf, city, None)
}

/// [`resolve`], with the request's country as well.
pub fn resolve_in(
    query: &str,
    cf: Option<(f64, f64)>,
    city: Option<String>,
    country: Option<&str>,
) -> Result<Point, BadPoint> {
    let get = |k: &str| {
        url::form_urlencoded::parse(query.trim_start_matches('?').as_bytes())
            .find(|(n, _)| n == k)
            .map(|(_, v)| v.trim().to_string())
            .filter(|v| !v.is_empty())
    };
    match (get("lat"), get("lon")) {
        (None, None) => {}
        (Some(a), Some(o)) => {
            let (Ok(lat), Ok(lon)) = (a.parse::<f64>(), o.parse::<f64>()) else {
                return Err(BadPoint("`lat` and `lon` must be numbers."));
            };
            if !valid(lat, lon) {
                return Err(BadPoint("`lat` and `lon` are out of range."));
            }
            return Ok(Point {
                lat: round2(lat),
                lon: round2(lon),
                source: PointSource::Query,
                city: None,
                country: None,
            });
        }
        _ => return Err(BadPoint("Send both `lat` and `lon`, or neither.")),
    }
    if let Some((lat, lon)) = cf.filter(|(a, o)| valid(*a, *o) && !(*a == 0.0 && *o == 0.0)) {
        return Ok(Point {
            lat: round2(lat),
            lon: round2(lon),
            source: PointSource::Request,
            city: city
                .map(|c| c.trim().chars().take(80).collect::<String>())
                .filter(|c| !c.is_empty()),
            country: country_code(country),
        });
    }
    Ok(Point {
        lat: DEFAULT_POINT.0,
        lon: DEFAULT_POINT.1,
        source: PointSource::Default,
        city: None,
        // The coordinates are unknown, but a known country still sets the
        // household's currency.
        country: country_code(country),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn query_wins_and_is_rounded() {
        let p = resolve(
            "lat=-17.8292&lon=31.0522",
            Some((51.5, -0.12)),
            Some("London".into()),
        )
        .unwrap();
        assert_eq!(
            (p.lat, p.lon, p.source),
            (-17.83, 31.05, PointSource::Query)
        );
        assert_eq!(p.city, None);
    }

    #[test]
    fn then_the_request_then_the_default() {
        let p = resolve("", Some((-20.15, 28.58)), Some(" Bulawayo ".into())).unwrap();
        assert_eq!(
            (p.lat, p.lon, p.source),
            (-20.15, 28.58, PointSource::Request)
        );
        assert_eq!(p.city.as_deref(), Some("Bulawayo"));
        let p = resolve("", None, None).unwrap();
        assert_eq!(
            (p.lat, p.lon, p.source),
            (-17.83, 31.05, PointSource::Default)
        );
        // (0, 0) is what an unknown location looks like, not a real place.
        assert_eq!(
            resolve("", Some((0.0, 0.0)), None).unwrap().source,
            PointSource::Default
        );
    }

    #[test]
    fn carries_the_request_country_only_for_its_own_point() {
        let p = resolve_in(
            "",
            Some((1.35, 103.82)),
            Some("Singapore".into()),
            Some("sg"),
        )
        .unwrap();
        assert_eq!(p.country.as_deref(), Some("SG"));
        let p = resolve_in("lat=1&lon=1", Some((1.35, 103.82)), None, Some("SG")).unwrap();
        assert_eq!(p.country, None, "a query point is not the request's");
        let p = resolve_in("", None, None, Some("SG")).unwrap();
        assert_eq!(
            (p.source, p.country.as_deref()),
            (PointSource::Default, Some("SG"))
        );
        for bad in ["XX", "T1", "", "SGP", "s"] {
            assert_eq!(country_code(Some(bad)), None, "{bad}");
        }
    }

    #[test]
    fn refuses_bad_points() {
        for q in [
            "lat=x&lon=1",
            "lat=91&lon=0",
            "lat=0&lon=181",
            "lat=1",
            "lon=1",
            "lat=NaN&lon=1",
        ] {
            assert!(resolve(q, None, None).is_err(), "{q}");
        }
    }
}
