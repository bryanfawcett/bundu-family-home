//! home.mukoko.com: Mukoko Home, the household dashboard and wall display.
//!
//! Every module but `entry` is plain Rust with no Workers dependency, tested
//! natively with `cargo test`. `entry` is the thin wasm fetch handler: it
//! reads the request, talks to WorkOS, the backend service bindings and the
//! static assets, and hands the results to these modules.

pub mod auth;
pub mod config;
pub mod pages;
pub mod session;

#[cfg(target_arch = "wasm32")]
mod entry;
