//! End-to-end encryption for the family chat.
//!
//! All cryptography is OpenMLS, an implementation of Messaging Layer Security
//! (RFC 9420). This crate only decides how the family uses it. The cipher suite
//! is a hybrid: X25519 together with ML-KEM-768, so a message stays closed as
//! long as either of the two holds. Signatures are Ed25519, which is not post
//! quantum: a future quantum computer could pretend to be a device from then
//! on, but could not open old messages.
//!
//! The caller has two duties that no library can take over:
//!
//! - **Save before you send.** [`Device::save`] after [`Device::seal`],
//!   [`Device::add`] and [`Device::remove`], and only then send the result. A
//!   device that sends, forgets, and starts again from an older state would use
//!   the same key twice.
//! - **One copy of a device at a time.** Two tabs with one saved state are the
//!   same mistake. The website takes a lock.

mod device;
mod error;
mod format;
#[cfg(not(target_arch = "wasm32"))]
mod native;
#[cfg(target_arch = "wasm32")]
mod web;

pub use device::{Applied, Change, Device, MAX_TEXT_BYTES, Member, Opened, code_of, owner_of};
pub use error::{Error, Result};
#[cfg(not(target_arch = "wasm32"))]
pub use native::call;

/// The epoch a sealed message belongs to, to put messages and changes in order.
pub fn epoch_of(sealed: &str) -> Result<u64> {
    format::parse_text(device::SUITE.into(), sealed).map(|(epoch, _)| epoch)
}

/// Whether a message's text is a sealed message of any version.
pub fn is_sealed(text: &str) -> bool {
    text.strip_prefix("sealed")
        .and_then(|rest| rest.split_once('.'))
        .is_some_and(|(v, _)| !v.is_empty() && v.bytes().all(|b| b.is_ascii_digit()))
}
