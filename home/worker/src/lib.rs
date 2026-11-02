//! Mukoko Home: Mukoko Pulse's home and desktop agent (mukoko-dev/mukoko-home#24).
//!
//! One Worker. It serves the Astro build (`home/web/dist`) through the
//! static assets binding and answers a small `/api/*` BFF:
//!
//! - **Pairing** (RFC 8628): `/api/pair/start` and `/api/pair/poll` talk to
//!   id-worker on the display's behalf. The `device_code` stays in a sealed
//!   cookie; the refresh token the device earns lives in another one. Page
//!   JavaScript never sees either.
//! - **Display**: `/api/display/sync` reads the device and its weather from
//!   the Nyuchi API with the device token, and sends the heartbeat.
//! - **People** (`/link`, `/devices`): "Sign in with Nyuchi" through the
//!   Nyuchi API's sign-in app flow, then the household's devices.
//!
//! Every module except `entry` is plain Rust with no Workers dependency and
//! is tested natively with `cargo test`. `entry` is the wasm fetch handler:
//! the I/O around these modules.

pub mod api;
pub mod config;
pub mod cookies;
pub mod device_flow;
pub mod person;
pub mod qr;
pub mod resilience;
pub mod route;
pub mod seal;

#[cfg(target_arch = "wasm32")]
mod entry;
#[cfg(target_arch = "wasm32")]
mod http;
