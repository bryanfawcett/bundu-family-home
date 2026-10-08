//! The BFF: the JSON routes the browser calls (`/api/*`), and the backend
//! call each one makes (decision H3, as corrected on 2026-10-08):
//!
//! - weather, forecast and air quality from the weather backend Worker
//!   `mukoko-weather-api`, through its service binding (`WEATHER_API`);
//! - news from the Nyuchi internal API (api.nyuchi.com), directly, server
//!   to server. Signed in, as the person (the RFC 8693 exchange with this
//!   app's key pair, as super-app-web); signed out, the public read.
//!
//! Never api.mukoko.com, and never an AI service.
//!
//! Every upstream call has a timeout and a fallback: a route never answers
//! 5xx because a backend is slow or down. It answers 200 with
//! `status: "degraded"` and the reason, so a wall display keeps showing
//! its last good data (mukoko-home#30: "each outbound call has a timeout
//! and a fallback"). Good answers carry a private cache lifetime; degraded
//! ones are never cached.
//!
//! The I/O is a closure ([`run`]): the Worker passes the real binding and
//! fetch, the tests pass a stub.

use crate::location::{BadPoint, Point};
use crate::time::{Offset, Zone};
use crate::widgets;
use serde_json::{Value, json};
use std::future::Future;

/// How long the BFF waits for a backend before falling back.
pub const UPSTREAM_TIMEOUT_MS: u64 = 5_000;

/// A backend the BFF calls.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Target {
    /// `mukoko-weather-api`, through the `WEATHER_API` service binding:
    /// weather, forecast and air quality (it fronts the other weather
    /// Workers itself).
    WeatherApi,
    /// The Nyuchi internal API (`NYUCHI_API_URL`), over HTTPS: a Worker
    /// cannot bind a Fly.io service.
    NyuchiApi,
}

impl Target {
    /// The service binding name in `wrangler.jsonc`, for a bound Worker.
    pub fn binding(self) -> Option<&'static str> {
        match self {
            Target::WeatherApi => Some("WEATHER_API"),
            Target::NyuchiApi => None,
        }
    }

    /// The backend's name, as the answers report it.
    pub fn service(self) -> &'static str {
        match self {
            Target::WeatherApi => "mukoko-weather-api",
            Target::NyuchiApi => "nyuchi-api",
        }
    }
}

/// The BFF routes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Bff {
    /// `GET /api/status`: is the weather backend reachable.
    Status,
    /// `GET /api/weather/current[?lat=&lon=]`
    WeatherCurrent,
    /// `GET /api/weather/forecast[?lat=&lon=]`
    WeatherForecast,
    /// `GET /api/weather/air-quality[?lat=&lon=]`
    AirQuality,
    /// `GET /api/news`
    News,
}

impl Bff {
    pub const ALL: [Bff; 5] = [
        Bff::Status,
        Bff::WeatherCurrent,
        Bff::WeatherForecast,
        Bff::AirQuality,
        Bff::News,
    ];

    pub fn path(self) -> &'static str {
        match self {
            Bff::Status => "/api/status",
            Bff::WeatherCurrent => "/api/weather/current",
            Bff::WeatherForecast => "/api/weather/forecast",
            Bff::AirQuality => "/api/weather/air-quality",
            Bff::News => "/api/news",
        }
    }

    pub fn from_path(path: &str) -> Option<Self> {
        Bff::ALL.into_iter().find(|b| b.path() == path)
    }

    /// The widget name the answer carries.
    pub fn widget(self) -> &'static str {
        match self {
            Bff::Status => "status",
            Bff::WeatherCurrent => "weather",
            Bff::WeatherForecast => "forecast",
            Bff::AirQuality => "air-quality",
            Bff::News => "news",
        }
    }

    /// Whether the route needs a location.
    pub fn located(self) -> bool {
        matches!(
            self,
            Bff::WeatherCurrent | Bff::WeatherForecast | Bff::AirQuality
        )
    }

    /// How long the browser may keep a good answer, in seconds. The
    /// location comes from the request, so the cache is the browser's own
    /// (`private`), never a shared one.
    pub fn max_age(self) -> u32 {
        match self {
            Bff::Status => 0,
            Bff::WeatherCurrent => 300,
            Bff::WeatherForecast => 900,
            Bff::AirQuality => 1_800,
            Bff::News => 600,
        }
    }

    /// What this route asks its backend for, at `p`.
    pub fn upstream(self, p: &Point) -> Upstream {
        let at = format!("lat={}&lon={}", p.lat, p.lon);
        let (target, path, person) = match self {
            Bff::Status => (Target::WeatherApi, "/health".to_string(), false),
            Bff::WeatherCurrent => (Target::WeatherApi, format!("/v1/weather?{at}"), false),
            Bff::WeatherForecast => (
                Target::WeatherApi,
                format!("/v1/forecast?{at}&days=6"),
                false,
            ),
            Bff::AirQuality => (Target::WeatherApi, format!("/v1/air-quality?{at}"), false),
            Bff::News => (
                Target::NyuchiApi,
                format!("/v1/news/articles?limit={}", widgets::NEWS_LIMIT * 2),
                true,
            ),
        };
        Upstream {
            target,
            path,
            person,
        }
    }
}

/// One call to a backend.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Upstream {
    pub target: Target,
    /// The path and query on the backend.
    pub path: String,
    /// Whether the call may act for the signed-in person (their person
    /// token goes in `Authorization` when there is one). Weather reads are
    /// public and never carry one.
    pub person: bool,
}

impl Upstream {
    /// The request URL. A service binding ignores the host and goes to the
    /// bound Worker (the URL only has to be absolute); the Nyuchi API is at
    /// `nyuchi_api_url`.
    pub fn url(&self, nyuchi_api_url: &str) -> String {
        match self.target {
            Target::WeatherApi => format!("https://{}.binding{}", self.target.service(), self.path),
            Target::NyuchiApi => format!("{}{}", nyuchi_api_url.trim_end_matches('/'), self.path),
        }
    }
}

/// What came back from the backend.
#[derive(Debug, Clone, PartialEq)]
pub enum Outcome {
    /// The backend answered: its status, its body if JSON, and the weather
    /// backend's `X-Weather-Provider` header.
    Answered {
        status: u16,
        body: Option<Value>,
        provider: Option<String>,
    },
    /// No answer within [`UPSTREAM_TIMEOUT_MS`].
    TimedOut,
    /// The binding or the base URL is missing, or the call failed before an
    /// answer.
    Unreachable,
}

impl Outcome {
    /// Shorthand for a JSON answer with no provider header.
    pub fn json(status: u16, body: Value) -> Self {
        Outcome::Answered {
            status,
            body: Some(body),
            provider: None,
        }
    }
}

/// What a route answers: the HTTP status, the JSON body, and its
/// `cache-control`.
#[derive(Debug, Clone, PartialEq)]
pub struct Reply {
    pub status: u16,
    pub body: Value,
    pub cache_control: String,
}

impl Reply {
    fn ok(bff: Bff, body: Value) -> Self {
        let age = bff.max_age();
        let cache_control = if age == 0 {
            "private, no-store".to_string()
        } else {
            format!("private, max-age={age}, stale-while-revalidate={}", age * 2)
        };
        Reply {
            status: 200,
            body,
            cache_control,
        }
    }

    fn uncached(status: u16, body: Value) -> Self {
        Reply {
            status,
            body,
            cache_control: "private, no-store".into(),
        }
    }
}

/// The request-side inputs of a route.
pub struct Ctx<'a> {
    /// The point, or why the request's `?lat=&lon=` was refused.
    pub point: Result<Point, BadPoint>,
    /// The request's time zone, for a point that is the request's own.
    pub zone: Option<&'a dyn Zone>,
    /// Unix seconds.
    pub now: i64,
}

fn reason(o: &Outcome) -> String {
    match o {
        Outcome::Answered {
            status,
            body: Some(_),
            ..
        } if (200..300).contains(status) => "unreadable answer".into(),
        Outcome::Answered {
            status, body: None, ..
        } if (200..300).contains(status) => "not JSON".into(),
        Outcome::Answered { status, .. } => format!("upstream HTTP {status}"),
        Outcome::TimedOut => "timeout".into(),
        Outcome::Unreachable => "unreachable".into(),
    }
}

/// Run a BFF route: make its upstream call with `call` and shape the answer
/// for the browser.
pub async fn run<F, Fut>(bff: Bff, ctx: Ctx<'_>, call: F) -> Reply
where
    F: FnOnce(Upstream) -> Fut,
    Fut: Future<Output = Outcome>,
{
    let point = match ctx.point {
        Ok(p) => p,
        Err(BadPoint(why)) if bff.located() => {
            return Reply::uncached(400, json!({ "status": "error", "detail": why }));
        }
        // Routes with no location ignore the query.
        Err(_) => crate::location::resolve("", None, None).expect("the default point"),
    };
    let up = bff.upstream(&point);
    let target = up.target;
    let outcome = call(up).await;

    if bff == Bff::Status {
        return Reply::uncached(200, status_body(target, &outcome));
    }

    let body = match &outcome {
        Outcome::Answered {
            status,
            body: Some(b),
            ..
        } if (200..300).contains(status) => Some(b),
        _ => None,
    };
    let provider = match &outcome {
        Outcome::Answered { provider, .. } => provider.as_deref(),
        _ => None,
    };
    let offset: Offset = match body {
        Some(b) => widgets::offset_for(b, &point, ctx.zone, ctx.now),
        None => crate::time::choose_offset(None, ctx.zone, point.lon, ctx.now),
    };
    let data = body.and_then(|b| match bff {
        Bff::WeatherCurrent => widgets::current(b, provider, offset, ctx.now),
        Bff::WeatherForecast => widgets::forecast(b, offset, ctx.now),
        Bff::AirQuality => widgets::air_quality(b, offset),
        Bff::News => widgets::news(b, offset, ctx.now),
        Bff::Status => None,
    });
    let located = bff.located().then(|| widgets::location_block(&point));
    match data {
        Some(d) => Reply::ok(
            bff,
            json!({
                "status": "ok",
                "widget": bff.widget(),
                "location": located,
                "time": widgets::time_block(offset),
                "data": d,
            }),
        ),
        None => Reply::uncached(
            200,
            json!({
                "status": "degraded",
                "widget": bff.widget(),
                "reason": reason(&outcome),
                "upstream": target.service(),
                "location": located,
                "time": widgets::time_block(offset),
                "data": null,
            }),
        ),
    }
}

fn status_body(t: Target, o: &Outcome) -> Value {
    let service = t.service();
    let upstream = match o {
        Outcome::Answered { status, body, .. } if (200..300).contains(status) => json!({
            "service": service,
            "reachable": true,
            "status": status,
            "version": body
                .as_ref()
                .and_then(|b| b.get("version"))
                .and_then(Value::as_str),
        }),
        Outcome::Answered { status, .. } => json!({
            "service": service,
            "reachable": true,
            "status": status,
            "reason": "upstream error",
        }),
        Outcome::TimedOut => json!({
            "service": service,
            "reachable": false,
            "reason": "timeout",
        }),
        Outcome::Unreachable => json!({
            "service": service,
            "reachable": false,
            "reason": "unreachable",
        }),
    };
    let ok = matches!(o, Outcome::Answered { status, .. } if (200..300).contains(status));
    json!({
        "status": if ok { "ok" } else { "degraded" },
        "upstream": upstream,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::location::{PointSource, resolve};
    use crate::time::{FixedZone, days_from_civil};
    use std::cell::RefCell;
    use std::pin::pin;
    use std::task::{Context, Poll, Waker};

    /// Drive a future that never really waits (the stubs answer at once).
    fn block_on<F: Future>(f: F) -> F::Output {
        let mut f = pin!(f);
        let mut cx = Context::from_waker(Waker::noop());
        loop {
            if let Poll::Ready(v) = f.as_mut().poll(&mut cx) {
                return v;
            }
        }
    }

    /// A stub backend: records the call, answers `outcome`.
    fn stub(
        seen: &RefCell<Vec<Upstream>>,
        outcome: Outcome,
    ) -> impl FnOnce(Upstream) -> std::future::Ready<Outcome> + '_ {
        move |u| {
            seen.borrow_mut().push(u);
            std::future::ready(outcome)
        }
    }

    fn noon() -> i64 {
        days_from_civil(2026, 10, 8) * 86_400 + 12 * 3_600
    }

    fn ctx(q: &str) -> Ctx<'static> {
        Ctx {
            point: resolve(q, None, None),
            zone: None,
            now: noon(),
        }
    }

    fn call(bff: Bff, c: Ctx<'_>, outcome: Outcome) -> (Reply, Vec<Upstream>) {
        let seen = RefCell::new(vec![]);
        let r = block_on(run(bff, c, stub(&seen, outcome)));
        (r, seen.into_inner())
    }

    const HARARE: &str = "lat=-17.83&lon=31.05";

    fn weather_body() -> Value {
        json!({
            "current": {"time": "2026-10-08T14:00", "temperature_2m": 27.6, "weather_code": 1},
            "hourly": {"time": ["2026-10-08T14:00"], "temperature_2m": [27.6], "weather_code": [1]},
            "daily": {"time": ["2026-10-08"], "temperature_2m_max": [29.0], "temperature_2m_min": [14.0],
                      "sunrise": ["2026-10-08T05:41"], "sunset": ["2026-10-08T18:12"]},
        })
    }

    /// Every way a backend can fail, for the fallback tests.
    fn failures() -> Vec<(Outcome, &'static str)> {
        vec![
            (Outcome::TimedOut, "timeout"),
            (Outcome::Unreachable, "unreachable"),
            (
                Outcome::json(503, json!({"detail": "down"})),
                "upstream HTTP 503",
            ),
            (
                Outcome::Answered {
                    status: 200,
                    body: None,
                    provider: None,
                },
                "not JSON",
            ),
            (
                Outcome::json(200, json!({"unexpected": true})),
                "unreadable answer",
            ),
        ]
    }

    #[test]
    fn status_calls_the_weather_backend_health() {
        let (r, seen) = call(
            Bff::Status,
            ctx(""),
            Outcome::json(200, json!({"status": "ok", "version": "0.3.1"})),
        );
        assert_eq!(r.status, 200);
        assert_eq!(r.body["status"], "ok");
        assert_eq!(r.body["upstream"]["version"], "0.3.1");
        assert_eq!(r.cache_control, "private, no-store");
        assert_eq!(seen[0].path, "/health");
        assert!(!seen[0].person);
        assert_eq!(seen[0].target.binding(), Some("WEATHER_API"));
        assert_eq!(
            seen[0].url("https://api.nyuchi.com"),
            "https://mukoko-weather-api.binding/health"
        );
    }

    #[test]
    fn status_falls_back_and_never_5xx() {
        for (outcome, _) in failures().into_iter().take(3) {
            let (r, _) = call(Bff::Status, ctx(""), outcome);
            assert_eq!(r.status, 200);
            assert_eq!(r.body["status"], "degraded");
        }
    }

    #[test]
    fn weather_current_over_the_binding() {
        let (r, seen) = call(
            Bff::WeatherCurrent,
            ctx(HARARE),
            Outcome::Answered {
                status: 200,
                body: Some(weather_body()),
                provider: Some("open-meteo".into()),
            },
        );
        assert_eq!(seen.len(), 1);
        assert_eq!(seen[0].target, Target::WeatherApi);
        assert_eq!(seen[0].path, "/v1/weather?lat=-17.83&lon=31.05");
        assert!(!seen[0].person, "weather is a public read");
        assert_eq!(r.status, 200);
        assert_eq!(
            r.cache_control,
            "private, max-age=300, stale-while-revalidate=600"
        );
        assert_eq!(r.body["status"], "ok");
        assert_eq!(r.body["widget"], "weather");
        assert_eq!(r.body["data"]["temperature_c"], 28);
        assert_eq!(r.body["data"]["provider"], "open-meteo");
        assert_eq!(r.body["location"]["source"], "query");
        // No payload offset, no zone: the longitude's, labelled approximate.
        assert_eq!(r.body["time"]["utc_offset_seconds"], 7_200);
        assert_eq!(r.body["time"]["source"], "longitude");
        assert_eq!(r.body["time"]["approximate"], true);
    }

    #[test]
    fn weather_uses_the_payload_offset_then_the_zone() {
        let mut body = weather_body();
        body["utc_offset_seconds"] = json!(10_800);
        let (r, _) = call(Bff::WeatherCurrent, ctx(HARARE), Outcome::json(200, body));
        assert_eq!(r.body["time"]["source"], "payload");
        assert_eq!(r.body["time"]["label"], "UTC+3");

        let zone = FixedZone(3_600);
        let c = Ctx {
            point: resolve("", Some((-17.83, 31.05)), Some("Harare".into())),
            zone: Some(&zone),
            now: noon(),
        };
        let (r, _) = call(Bff::WeatherCurrent, c, Outcome::json(200, weather_body()));
        assert_eq!(r.body["time"]["source"], "location");
        assert_eq!(r.body["location"]["city"], "Harare");
        assert_eq!(r.body["location"]["source"], "request");
    }

    #[test]
    fn forecast_and_air_quality_paths() {
        let (r, seen) = call(
            Bff::WeatherForecast,
            ctx(HARARE),
            Outcome::json(
                200,
                json!({"data": [{"date": "2026-10-08", "weather_code": 0, "high": 29, "low": 14}],
                       "source": "tomorrow"}),
            ),
        );
        assert_eq!(seen[0].path, "/v1/forecast?lat=-17.83&lon=31.05&days=6");
        assert_eq!(r.body["data"]["days"][0]["day"], "Today");
        assert_eq!(
            r.cache_control,
            "private, max-age=900, stale-while-revalidate=1800"
        );

        let (r, seen) = call(
            Bff::AirQuality,
            ctx(HARARE),
            Outcome::json(
                200,
                json!({"aqi": 42, "level": "good", "dominantPollutant": "pm10"}),
            ),
        );
        assert_eq!(seen[0].path, "/v1/air-quality?lat=-17.83&lon=31.05");
        assert_eq!(r.body["data"]["label"], "Good");
        assert_eq!(r.body["data"]["dominant"], "PM10");
        assert_eq!(
            r.cache_control,
            "private, max-age=1800, stale-while-revalidate=3600"
        );
    }

    #[test]
    fn news_on_the_nyuchi_api() {
        let (r, seen) = call(
            Bff::News,
            ctx("lat=1&lon=1"),
            Outcome::json(
                200,
                json!({"data": [{"_id": "a1", "headline": "Hello", "datePublished": "2026-10-08T11:00:00"}]}),
            ),
        );
        assert_eq!(seen[0].target, Target::NyuchiApi);
        assert_eq!(seen[0].target.binding(), None);
        assert_eq!(seen[0].path, "/v1/news/articles?limit=12");
        assert!(seen[0].person, "news acts for the person when signed in");
        assert_eq!(
            seen[0].url("https://api.nyuchi.com/"),
            "https://api.nyuchi.com/v1/news/articles?limit=12"
        );
        assert_eq!(r.body["data"]["articles"][0]["headline"], "Hello");
        assert_eq!(r.body["location"], Value::Null, "news is not located");
        assert_eq!(
            r.cache_control,
            "private, max-age=600, stale-while-revalidate=1200"
        );
    }

    #[test]
    fn every_widget_route_falls_back_and_never_5xx() {
        for bff in [
            Bff::WeatherCurrent,
            Bff::WeatherForecast,
            Bff::AirQuality,
            Bff::News,
        ] {
            for (outcome, why) in failures() {
                let (r, _) = call(bff, ctx(HARARE), outcome);
                assert_eq!(r.status, 200, "{bff:?} {why}");
                assert_eq!(r.body["status"], "degraded", "{bff:?} {why}");
                assert_eq!(r.body["reason"], why, "{bff:?}");
                assert_eq!(r.body["data"], Value::Null);
                assert_eq!(
                    r.cache_control, "private, no-store",
                    "a fallback is never cached"
                );
                assert!(r.body["time"]["utc_offset_seconds"].is_i64());
            }
        }
    }

    #[test]
    fn a_bad_point_is_a_400_for_located_routes_only() {
        let (r, seen) = call(
            Bff::WeatherCurrent,
            ctx("lat=999&lon=0"),
            Outcome::Unreachable,
        );
        assert_eq!(r.status, 400);
        assert!(seen.is_empty(), "no upstream call for a bad point");
        let (r, seen) = call(
            Bff::News,
            ctx("lat=999&lon=0"),
            Outcome::json(200, json!({"data": []})),
        );
        assert_eq!(r.status, 200);
        assert_eq!(seen.len(), 1);
    }

    #[test]
    fn the_default_point_when_nothing_is_known() {
        let (r, seen) = call(Bff::AirQuality, ctx(""), Outcome::Unreachable);
        assert_eq!(seen[0].path, "/v1/air-quality?lat=-17.83&lon=31.05");
        assert_eq!(r.body["location"]["source"], PointSource::Default.as_str());
    }

    #[test]
    fn paths() {
        for b in Bff::ALL {
            assert_eq!(Bff::from_path(b.path()), Some(b));
        }
        assert_eq!(Bff::from_path("/api/weather"), None);
        assert_eq!(Bff::from_path("/api/news/x"), None);
        assert_eq!(Bff::from_path("/status"), None);
    }

    #[test]
    fn no_route_calls_api_mukoko_com_or_ai() {
        let p = resolve("", None, None).unwrap();
        for b in Bff::ALL {
            let u = b.upstream(&p);
            let url = u.url("https://api.nyuchi.com");
            assert!(!url.contains("api.mukoko.com"), "{url}");
            let first = u.path.trim_start_matches("/v1").split(['/', '?']).nth(1);
            assert_ne!(first, Some("ai"), "{url}");
        }
    }
}
