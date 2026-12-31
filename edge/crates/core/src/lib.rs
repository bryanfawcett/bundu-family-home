//! home.mukoko.com, the parts with no Workers dependency: which handler a
//! request goes to, and what each BFF route asks its backend for.
//!
//! The call path (mukoko-home#30, decision H3 as corrected by the owner on
//! 2026-10-08): the browser calls this app's `/api/*` (the BFF). The BFF
//! reaches weather through service bindings to the weather backend Workers
//! (`WEATHER_API` → `mukoko-weather-api`), and everything else directly on
//! the Nyuchi internal API (api.nyuchi.com, server to server, with this
//! app's key pair). It never goes through api.mukoko.com, which is for
//! external consumers. The home Worker has no database.
//!
//! Everything here is tested natively with `cargo test`; the Worker
//! (`worker/src/entry.rs`) is the I/O around it.

pub mod bff;
pub mod family;
pub mod location;
pub mod markets;
pub mod route;
pub mod time;
pub mod widgets;

pub use bff::{Bff, Ctx, Outcome, Reply, Target, Upstream};
pub use route::{Route, SecretUse, route};
