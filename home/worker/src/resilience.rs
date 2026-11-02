//! One outbound client for every upstream call (Mzizi N5 resilience, N8
//! assurance): a timeout on every request, bounded retries with full
//! jitter on idempotent calls only, and a circuit breaker per upstream.
//!
//! TODO(mzizi): upstream this into `mzizi-roots-server`. Mzizi Roots has no
//! N5 crate yet (`mzizi-resilience` is planned) and no Workers adapter
//! (`mzizi-worker`), so the sans-IO core lives here: it takes a `Transport`
//! for the I/O, which `http` implements on workers-rs and the tests
//! implement with scripted faults (the chaos tests below).

use std::cell::RefCell;
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Method {
    Get,
    Post,
    Put,
    Patch,
    Delete,
}

impl Method {
    /// RFC 9110 §9.2.2. POST and PATCH are never retried blindly: a lost
    /// answer to a token refresh, an approval or a revoke must not be
    /// replayed.
    pub fn idempotent(self) -> bool {
        matches!(self, Method::Get | Method::Put | Method::Delete)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OutRequest {
    pub method: Method,
    pub url: String,
    pub headers: Vec<(String, String)>,
    pub body: Option<String>,
}

impl OutRequest {
    pub fn new(method: Method, url: impl Into<String>) -> Self {
        OutRequest {
            method,
            url: url.into(),
            headers: vec![("accept".into(), "application/json".into())],
            body: None,
        }
    }
    pub fn header(mut self, k: &str, v: &str) -> Self {
        self.headers.push((k.into(), v.into()));
        self
    }
    pub fn bearer(self, token: &str) -> Self {
        self.header("authorization", &format!("Bearer {token}"))
    }
    pub fn json(mut self, body: &serde_json::Value) -> Self {
        self.headers
            .push(("content-type".into(), "application/json".into()));
        self.body = Some(body.to_string());
        self
    }
    pub fn form(mut self, body: String) -> Self {
        self.headers.push((
            "content-type".into(),
            "application/x-www-form-urlencoded".into(),
        ));
        self.body = Some(body);
        self
    }
    /// The path only, for logs: never a query, a token or a body.
    pub fn log_route(&self) -> String {
        url::Url::parse(&self.url)
            .map(|u| u.path().to_string())
            .unwrap_or_default()
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OutResponse {
    pub status: u16,
    pub body: String,
}

impl OutResponse {
    pub fn json(&self) -> serde_json::Value {
        serde_json::from_str(&self.body).unwrap_or(serde_json::Value::Null)
    }
    pub fn ok(&self) -> bool {
        (200..300).contains(&self.status)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TransportError {
    Timeout,
    Network(String),
}

/// The I/O the client needs. Not `Send`: a Worker isolate is one thread.
#[allow(async_fn_in_trait)]
pub trait Transport {
    async fn send(&self, req: &OutRequest, timeout_ms: u64) -> Result<OutResponse, TransportError>;
    async fn sleep(&self, ms: u64);
    fn now_ms(&self) -> u64;
    /// A uniform random number in [0, 1).
    fn random(&self) -> f64;
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Policy {
    pub timeout_ms: u64,
    /// Attempts in total, the first included. Only idempotent calls get
    /// more than one.
    pub max_attempts: u32,
    pub base_backoff_ms: u64,
    pub max_backoff_ms: u64,
}

impl Policy {
    /// Reads: 5 s each, up to 3 attempts.
    pub const READ: Policy = Policy {
        timeout_ms: 5_000,
        max_attempts: 3,
        base_backoff_ms: 150,
        max_backoff_ms: 1_200,
    };
    /// Writes and token calls: 8 s, one attempt.
    pub const WRITE: Policy = Policy {
        timeout_ms: 8_000,
        max_attempts: 1,
        base_backoff_ms: 0,
        max_backoff_ms: 0,
    };

    /// Full-jitter exponential backoff before attempt `attempt` (1-based
    /// count of attempts already made).
    pub fn backoff_ms(&self, attempt: u32, random: f64) -> u64 {
        let cap = self
            .base_backoff_ms
            .saturating_mul(1u64 << attempt.min(16))
            .min(self.max_backoff_ms);
        (cap as f64 * random.clamp(0.0, 1.0)) as u64
    }
}

/// Statuses worth another try on an idempotent call.
pub fn retryable(status: u16) -> bool {
    matches!(status, 429 | 500 | 502 | 503 | 504)
}

/// Statuses that count against the upstream's breaker. A 429 is the
/// upstream protecting itself, not failing, so it does not open it.
fn breaker_failure(status: u16) -> bool {
    matches!(status, 500 | 502 | 503 | 504)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BreakerState {
    Closed,
    Open,
    HalfOpen,
}

/// A consecutive-failure circuit breaker. After `threshold` failures in a
/// row it opens and fails fast for `cooldown_ms`; then one probe is let
/// through (half-open): success closes it, failure opens it again.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Breaker {
    pub threshold: u32,
    pub cooldown_ms: u64,
    failures: u32,
    opened_at: Option<u64>,
    probing: bool,
}

impl Default for Breaker {
    fn default() -> Self {
        Breaker::new(5, 30_000)
    }
}

impl Breaker {
    pub fn new(threshold: u32, cooldown_ms: u64) -> Self {
        Breaker {
            threshold,
            cooldown_ms,
            failures: 0,
            opened_at: None,
            probing: false,
        }
    }

    pub fn state(&self, now_ms: u64) -> BreakerState {
        match self.opened_at {
            None => BreakerState::Closed,
            Some(t) if now_ms.saturating_sub(t) >= self.cooldown_ms => BreakerState::HalfOpen,
            Some(_) => BreakerState::Open,
        }
    }

    /// May a request go out now?
    pub fn allow(&mut self, now_ms: u64) -> bool {
        match self.state(now_ms) {
            BreakerState::Closed => true,
            BreakerState::Open => false,
            BreakerState::HalfOpen if self.probing => false,
            BreakerState::HalfOpen => {
                self.probing = true;
                true
            }
        }
    }

    pub fn success(&mut self) {
        self.failures = 0;
        self.opened_at = None;
        self.probing = false;
    }

    pub fn failure(&mut self, now_ms: u64) {
        self.failures += 1;
        if self.probing || self.failures >= self.threshold {
            self.opened_at = Some(now_ms);
            self.probing = false;
        }
    }
}

/// The breakers, one per upstream, for the life of the isolate.
#[derive(Debug, Default)]
pub struct Breakers {
    by_upstream: HashMap<String, Breaker>,
}

impl Breakers {
    pub fn get(&mut self, upstream: &str) -> &mut Breaker {
        self.by_upstream.entry(upstream.to_string()).or_default()
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CallError {
    /// The breaker is open: the upstream was not called.
    CircuitOpen,
    Timeout,
    Network(String),
}

impl std::fmt::Display for CallError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            CallError::CircuitOpen => write!(f, "circuit open"),
            CallError::Timeout => write!(f, "timed out"),
            CallError::Network(e) => write!(f, "network: {e}"),
        }
    }
}

/// Call `upstream` with `req` under `policy`. Any HTTP answer comes back as
/// `Ok` (the last one, after retries), for the caller to read; only "no
/// answer at all" is an `Err`.
pub async fn call<T: Transport>(
    t: &T,
    breakers: &RefCell<Breakers>,
    upstream: &str,
    req: &OutRequest,
    policy: Policy,
) -> Result<OutResponse, CallError> {
    let attempts = if req.method.idempotent() {
        policy.max_attempts.max(1)
    } else {
        1
    };
    let mut last: Result<OutResponse, CallError> = Err(CallError::Network("not sent".into()));
    for attempt in 1..=attempts {
        if !breakers.borrow_mut().get(upstream).allow(t.now_ms()) {
            // Fail fast; an earlier attempt's answer, if any, is better.
            return match last {
                Ok(r) => Ok(r),
                Err(_) => Err(CallError::CircuitOpen),
            };
        }
        let result = t.send(req, policy.timeout_ms).await;
        let now = t.now_ms();
        let again = match &result {
            Ok(r) if breaker_failure(r.status) => {
                breakers.borrow_mut().get(upstream).failure(now);
                true
            }
            Ok(r) => {
                breakers.borrow_mut().get(upstream).success();
                retryable(r.status)
            }
            Err(_) => {
                breakers.borrow_mut().get(upstream).failure(now);
                true
            }
        };
        last = result.map_err(|e| match e {
            TransportError::Timeout => CallError::Timeout,
            TransportError::Network(m) => CallError::Network(m),
        });
        if !again || attempt == attempts {
            break;
        }
        t.sleep(policy.backoff_ms(attempt, t.random())).await;
    }
    last
}

#[cfg(test)]
mod tests {
    //! Chaos tests: the upstream answers 5xx, times out or drops the
    //! connection, and the client must retry only what is safe to retry,
    //! back off with jitter, and stop calling a failing upstream.

    use super::*;
    use futures::executor::block_on;
    use std::cell::{Cell, RefCell};
    use std::collections::VecDeque;

    type Step = Result<u16, TransportError>;

    struct Chaos {
        script: RefCell<VecDeque<Step>>,
        sent: Cell<u32>,
        slept: RefCell<Vec<u64>>,
        clock: Cell<u64>,
        /// How long each call "takes" on the fake clock.
        latency_ms: u64,
    }

    impl Chaos {
        fn new(script: Vec<Step>) -> Self {
            Chaos {
                script: RefCell::new(script.into()),
                sent: Cell::new(0),
                slept: RefCell::new(vec![]),
                clock: Cell::new(1_000_000),
                latency_ms: 10,
            }
        }
        fn advance(&self, ms: u64) {
            self.clock.set(self.clock.get() + ms);
        }
    }

    impl Transport for Chaos {
        async fn send(
            &self,
            _req: &OutRequest,
            timeout_ms: u64,
        ) -> Result<OutResponse, TransportError> {
            self.sent.set(self.sent.get() + 1);
            let step = self.script.borrow_mut().pop_front().unwrap_or(Ok(200));
            match step {
                Err(TransportError::Timeout) => {
                    self.advance(timeout_ms);
                    Err(TransportError::Timeout)
                }
                Err(e) => Err(e),
                Ok(status) => {
                    self.advance(self.latency_ms);
                    Ok(OutResponse {
                        status,
                        body: format!("{{\"status\":{status}}}"),
                    })
                }
            }
        }
        async fn sleep(&self, ms: u64) {
            self.slept.borrow_mut().push(ms);
            self.advance(ms);
        }
        fn now_ms(&self) -> u64 {
            self.clock.get()
        }
        fn random(&self) -> f64 {
            0.5
        }
    }

    fn get() -> OutRequest {
        OutRequest::new(Method::Get, "https://api.example/v1/devices/me?x=secret")
    }
    fn post() -> OutRequest {
        OutRequest::new(Method::Post, "https://id.example/oauth/token").form("a=b".into())
    }

    #[test]
    fn retries_idempotent_reads_through_5xx() {
        let t = Chaos::new(vec![Ok(503), Ok(502), Ok(200)]);
        let b = RefCell::new(Breakers::default());
        let r = block_on(call(&t, &b, "api", &get(), Policy::READ)).unwrap();
        assert_eq!(r.status, 200);
        assert_eq!(t.sent.get(), 3);
        // Full jitter at 0.5 of 300 ms, then of 600 ms.
        assert_eq!(*t.slept.borrow(), vec![150, 300]);
        assert_eq!(
            b.borrow_mut().get("api").state(t.now_ms()),
            BreakerState::Closed
        );
    }

    #[test]
    fn gives_up_after_the_budget_and_returns_the_last_answer() {
        let t = Chaos::new(vec![Ok(500), Ok(500), Ok(504), Ok(200)]);
        let b = RefCell::new(Breakers::default());
        let r = block_on(call(&t, &b, "api", &get(), Policy::READ)).unwrap();
        assert_eq!(r.status, 504);
        assert_eq!(t.sent.get(), 3, "bounded: never more than max_attempts");
    }

    #[test]
    fn retries_timeouts_and_dropped_connections() {
        let t = Chaos::new(vec![
            Err(TransportError::Timeout),
            Err(TransportError::Network("reset".into())),
            Ok(200),
        ]);
        let b = RefCell::new(Breakers::default());
        assert_eq!(
            block_on(call(&t, &b, "api", &get(), Policy::READ))
                .unwrap()
                .status,
            200
        );
        let t = Chaos::new(vec![Err(TransportError::Timeout); 3]);
        assert_eq!(
            block_on(call(&t, &b, "api2", &get(), Policy::READ)),
            Err(CallError::Timeout)
        );
    }

    #[test]
    fn never_retries_a_post() {
        let t = Chaos::new(vec![Ok(503), Ok(200)]);
        let b = RefCell::new(Breakers::default());
        let policy = Policy {
            max_attempts: 5,
            ..Policy::READ
        };
        assert_eq!(
            block_on(call(&t, &b, "id", &post(), policy))
                .unwrap()
                .status,
            503
        );
        assert_eq!(t.sent.get(), 1);
        let t = Chaos::new(vec![Err(TransportError::Timeout)]);
        assert_eq!(
            block_on(call(&t, &b, "id", &post(), policy)),
            Err(CallError::Timeout)
        );
        assert_eq!(t.sent.get(), 1, "a lost token answer is never replayed");
    }

    #[test]
    fn client_errors_are_answers_not_failures() {
        let t = Chaos::new(vec![Ok(404), Ok(200)]);
        let b = RefCell::new(Breakers::default());
        assert_eq!(
            block_on(call(&t, &b, "api", &get(), Policy::READ))
                .unwrap()
                .status,
            404
        );
        assert_eq!(t.sent.get(), 1);
    }

    #[test]
    fn rate_limits_are_retried_but_do_not_open_the_breaker() {
        let t = Chaos::new(vec![Ok(429); 10]);
        let b = RefCell::new(Breakers::default());
        for _ in 0..3 {
            let _ = block_on(call(&t, &b, "api", &get(), Policy::READ));
        }
        assert_eq!(
            b.borrow_mut().get("api").state(t.now_ms()),
            BreakerState::Closed
        );
    }

    #[test]
    fn breaker_opens_fails_fast_then_probes() {
        // Five failures in a row open it.
        let t = Chaos::new(vec![Ok(503); 5]);
        let b = RefCell::new(Breakers::default());
        let one = Policy {
            max_attempts: 1,
            ..Policy::READ
        };
        for _ in 0..5 {
            let _ = block_on(call(&t, &b, "api", &get(), one));
        }
        assert_eq!(t.sent.get(), 5);
        assert_eq!(
            b.borrow_mut().get("api").state(t.now_ms()),
            BreakerState::Open
        );

        // Open: no call goes out.
        assert_eq!(
            block_on(call(&t, &b, "api", &get(), Policy::READ)),
            Err(CallError::CircuitOpen)
        );
        assert_eq!(t.sent.get(), 5);
        // Another upstream is unaffected.
        assert!(block_on(call(&t, &b, "id", &get(), one)).is_ok());

        // After the cooldown, one probe; it fails, so it opens again.
        t.advance(30_000);
        t.script.borrow_mut().push_back(Ok(500));
        let _ = block_on(call(&t, &b, "api", &get(), one));
        assert_eq!(
            b.borrow_mut().get("api").state(t.now_ms()),
            BreakerState::Open
        );

        // Next probe succeeds: closed.
        t.advance(30_000);
        assert_eq!(
            block_on(call(&t, &b, "api", &get(), one)).unwrap().status,
            200
        );
        assert_eq!(
            b.borrow_mut().get("api").state(t.now_ms()),
            BreakerState::Closed
        );
    }

    #[test]
    fn half_open_lets_one_probe_through() {
        let mut br = Breaker::new(1, 100);
        br.failure(0);
        assert!(!br.allow(50));
        assert!(br.allow(100), "the probe");
        assert!(!br.allow(101), "only one probe at a time");
        br.success();
        assert!(br.allow(102));
    }

    #[test]
    fn mid_retry_open_breaker_keeps_the_last_answer() {
        let t = Chaos::new(vec![Ok(503), Ok(503)]);
        let b = RefCell::new(Breakers::default());
        // Four failures already: the first attempt's failure opens it.
        for _ in 0..4 {
            b.borrow_mut().get("api").failure(t.now_ms());
        }
        let r = block_on(call(&t, &b, "api", &get(), Policy::READ)).unwrap();
        assert_eq!(r.status, 503);
        assert_eq!(t.sent.get(), 1);
    }

    #[test]
    fn backoff_is_bounded() {
        let p = Policy::READ;
        assert_eq!(p.backoff_ms(1, 1.0), 300);
        assert_eq!(p.backoff_ms(10, 1.0), 1_200);
        assert_eq!(p.backoff_ms(40, 1.0), 1_200);
        assert_eq!(p.backoff_ms(1, 0.0), 0);
    }

    #[test]
    fn logs_never_carry_the_query() {
        assert_eq!(get().log_route(), "/v1/devices/me");
    }
}
