//! The resilient client's transport on workers-rs: `fetch` with an abort
//! timer, `setTimeout` sleeps, `Date.now()` and `Math.random()`.

use crate::resilience::{
    self, Breakers, CallError, Method as M, OutRequest, OutResponse, Policy, Transport,
    TransportError,
};
use futures::future::{Either, select};
use std::cell::RefCell;
use std::time::Duration;
use worker::wasm_bindgen::JsValue;
use worker::*;

pub struct WorkerTransport;

impl Transport for WorkerTransport {
    async fn send(
        &self,
        req: &OutRequest,
        timeout_ms: u64,
    ) -> std::result::Result<OutResponse, TransportError> {
        let built = (|| -> Result<Request> {
            let h = Headers::new();
            for (k, v) in &req.headers {
                h.set(k, v)?;
            }
            let mut init = RequestInit::new();
            init.with_method(match req.method {
                M::Get => Method::Get,
                M::Post => Method::Post,
                M::Put => Method::Put,
                M::Patch => Method::Patch,
                M::Delete => Method::Delete,
            })
            .with_headers(h);
            if let Some(b) = &req.body {
                init.with_body(Some(JsValue::from_str(b)));
            }
            Request::new_with_init(&req.url, &init)
        })()
        .map_err(|e| TransportError::Network(e.to_string()))?;

        let controller = AbortController::default();
        let signal = controller.signal();
        let exchange = async move {
            let mut resp = Fetch::Request(built).send_with_signal(&signal).await?;
            let status = resp.status_code();
            let body = resp.text().await.unwrap_or_default();
            Ok::<_, Error>(OutResponse { status, body })
        };
        let timer = Delay::from(Duration::from_millis(timeout_ms));
        match select(Box::pin(exchange), timer).await {
            Either::Left((Ok(r), _)) => Ok(r),
            Either::Left((Err(e), _)) => Err(TransportError::Network(e.to_string())),
            Either::Right(_) => {
                controller.abort();
                Err(TransportError::Timeout)
            }
        }
    }

    async fn sleep(&self, ms: u64) {
        Delay::from(Duration::from_millis(ms)).await;
    }

    fn now_ms(&self) -> u64 {
        Date::now().as_millis()
    }

    fn random(&self) -> f64 {
        js_sys::Math::random()
    }
}

thread_local! {
    /// One set of breakers per isolate: a failing upstream is remembered
    /// across the requests this isolate serves.
    static BREAKERS: &'static RefCell<Breakers> = Box::leak(Box::new(RefCell::new(Breakers::default())));
}

/// Call an upstream through the breaker, with the policy's timeout and
/// retries. Logs the route (never the query, a token or a body) on failure.
pub async fn call(
    upstream: &str,
    req: &OutRequest,
    policy: Policy,
) -> std::result::Result<OutResponse, CallError> {
    let breakers = BREAKERS.with(|b| *b);
    let r = resilience::call(&WorkerTransport, breakers, upstream, req, policy).await;
    match &r {
        Err(e) => console_warn!("{upstream} {}: {e}", req.log_route()),
        Ok(resp) if resp.status >= 500 => {
            console_warn!("{upstream} {}: HTTP {}", req.log_route(), resp.status)
        }
        _ => {}
    }
    r
}
