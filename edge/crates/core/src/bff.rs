//! The BFF: the JSON routes the browser calls (`/api/*`), and the backend
//! call each one makes: a weather backend Worker through its service
//! binding ([`Target`]). Nyuchi internal API calls (api.nyuchi.com) join in
//! P1, as direct server-to-server calls.
//!
//! Every upstream call has a timeout and a fallback: a route never answers
//! 5xx because a backend is slow or down. It answers with what it has and
//! says the upstream is degraded, so a wall display keeps showing its last
//! good data (mukoko-home#30 acceptance: "each outbound call has a timeout
//! and a fallback").
//!
//! The I/O is a closure ([`run`]): the Worker passes the real binding, the
//! tests pass a stub.

use serde_json::{Value, json};
use std::future::Future;

/// How long the BFF waits for a backend before falling back.
pub const UPSTREAM_TIMEOUT_MS: u64 = 5_000;

/// A backend Worker the BFF reaches through a service binding.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Target {
    /// `mukoko-weather-api`: weather, forecast, air quality, places and
    /// Shamwari Weather (it fronts the other weather Workers itself).
    WeatherApi,
}

impl Target {
    /// The binding name in `wrangler.jsonc`.
    pub fn binding(self) -> &'static str {
        match self {
            Target::WeatherApi => "WEATHER_API",
        }
    }

    /// The bound Worker's name.
    pub fn service(self) -> &'static str {
        match self {
            Target::WeatherApi => "mukoko-weather-api",
        }
    }
}

/// The BFF routes. P0 has one: the backend status. P1 adds the read-only
/// widgets (weather, forecast, air quality on `mukoko-weather-api`; news on
/// the Nyuchi internal API).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Bff {
    /// `GET /api/status`: is the weather backend reachable through its
    /// binding.
    Status,
}

impl Bff {
    pub fn from_path(path: &str) -> Option<Self> {
        match path {
            "/api/status" => Some(Bff::Status),
            _ => None,
        }
    }

    /// What this route asks its backend for.
    pub fn upstream(self) -> Upstream {
        match self {
            Bff::Status => Upstream {
                target: Target::WeatherApi,
                method: "GET",
                path: "/health".into(),
                person: false,
            },
        }
    }
}

/// One call to a backend Worker through its binding.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Upstream {
    pub target: Target,
    pub method: &'static str,
    /// The path and query on the backend.
    pub path: String,
    /// Whether the call acts for the signed-in person (their platform token
    /// goes in `Authorization`). Public reads carry no token.
    pub person: bool,
}

impl Upstream {
    /// The request URL. A service binding ignores the host and goes to the
    /// bound Worker; the URL only has to be absolute.
    pub fn url(&self) -> String {
        format!("https://{}.binding{}", self.target.service(), self.path)
    }
}

/// What came back from the binding.
#[derive(Debug, Clone, PartialEq)]
pub enum Outcome {
    /// The backend answered: its status and its body, if the body was JSON.
    Answered { status: u16, body: Option<Value> },
    /// No answer within [`UPSTREAM_TIMEOUT_MS`].
    TimedOut,
    /// The binding is missing or the call failed before an answer.
    Unreachable,
}

/// Run a BFF route: make its upstream call with `call` and shape the answer
/// for the browser. Returns the HTTP status and the JSON body.
pub async fn run<F, Fut>(bff: Bff, call: F) -> (u16, Value)
where
    F: FnOnce(Upstream) -> Fut,
    Fut: Future<Output = Outcome>,
{
    let outcome = call(bff.upstream()).await;
    match bff {
        Bff::Status => (200, status_body(bff.upstream().target, &outcome)),
    }
}

fn status_body(t: Target, o: &Outcome) -> Value {
    let service = t.service();
    let upstream = match o {
        Outcome::Answered { status, body } if (200..300).contains(status) => json!({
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

    /// A stub binding: records the call, answers `outcome`.
    fn stub(
        seen: &RefCell<Vec<Upstream>>,
        outcome: Outcome,
    ) -> impl FnOnce(Upstream) -> std::future::Ready<Outcome> + '_ {
        move |u| {
            seen.borrow_mut().push(u);
            std::future::ready(outcome)
        }
    }

    #[test]
    fn status_calls_the_weather_backend_health() {
        let seen = RefCell::new(vec![]);
        let (code, body) = block_on(run(
            Bff::Status,
            stub(
                &seen,
                Outcome::Answered {
                    status: 200,
                    body: Some(json!({"status": "ok", "version": "0.3.1"})),
                },
            ),
        ));
        assert_eq!(code, 200);
        assert_eq!(body["status"], "ok");
        assert_eq!(body["upstream"]["reachable"], true);
        assert_eq!(body["upstream"]["version"], "0.3.1");
        let seen = seen.into_inner();
        assert_eq!(seen.len(), 1);
        assert_eq!(seen[0].method, "GET");
        assert_eq!(seen[0].path, "/health");
        assert!(!seen[0].person, "a status check carries no person token");
        assert_eq!(seen[0].target, Target::WeatherApi);
        assert_eq!(seen[0].target.binding(), "WEATHER_API");
        assert_eq!(body["upstream"]["service"], "mukoko-weather-api");
        assert_eq!(seen[0].url(), "https://mukoko-weather-api.binding/health");
    }

    #[test]
    fn status_falls_back_and_never_5xx() {
        for (outcome, reason) in [
            (Outcome::TimedOut, "timeout"),
            (Outcome::Unreachable, "unreachable"),
            (
                Outcome::Answered {
                    status: 503,
                    body: None,
                },
                "upstream error",
            ),
        ] {
            let seen = RefCell::new(vec![]);
            let (code, body) = block_on(run(Bff::Status, stub(&seen, outcome)));
            assert_eq!(code, 200, "{reason}");
            assert_eq!(body["status"], "degraded", "{reason}");
            assert_eq!(body["upstream"]["reason"], reason);
        }
    }

    #[test]
    fn paths() {
        assert_eq!(Bff::from_path("/api/status"), Some(Bff::Status));
        assert_eq!(Bff::from_path("/api/weather"), None);
        assert_eq!(Bff::from_path("/status"), None);
    }
}
