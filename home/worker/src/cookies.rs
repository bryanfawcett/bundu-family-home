//! The Worker's cookies. Every one is `__Host-` (this host only, `Path=/`,
//! `Secure`), `HttpOnly` and `SameSite=Strict`, and every value is sealed
//! (`seal`). Page JavaScript can read none of them.

/// The pairing in progress: the `device_code` and the polling interval.
pub const PAIR: &str = "__Host-mh_pair";
/// The paired device: its refresh token (rotated on every refresh).
pub const DEVICE: &str = "__Host-mh_device";
/// The signed-in person on `/link` and `/devices`: their Nyuchi API token.
pub const PERSON: &str = "__Host-mh_person";
/// A sign-in in progress: the anti-forgery nonce and the page to return to.
pub const SIGNIN: &str = "__Host-mh_signin";

/// A device stays paired for 60 days without being seen (the API's session
/// window); each refresh re-sets the cookie, so an active display stays
/// paired until it is revoked.
pub const DEVICE_MAX_AGE: u64 = 60 * 24 * 60 * 60;
/// Ten minutes to finish signing in.
pub const SIGNIN_MAX_AGE: u64 = 600;
/// A person's sign-in on this app lasts at most a day; their token may be
/// shorter-lived, in which case that wins.
pub const PERSON_MAX_AGE: u64 = 24 * 60 * 60;

pub fn set(name: &str, value: &str, max_age: u64) -> String {
    format!("{name}={value}; Path=/; Max-Age={max_age}; Secure; HttpOnly; SameSite=Strict")
}

pub fn clear(name: &str) -> String {
    format!("{name}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict")
}

/// One cookie's value from a `Cookie` header.
pub fn read<'a>(header: &'a str, name: &str) -> Option<&'a str> {
    header.split(';').find_map(|part| {
        let (k, v) = part.trim().split_once('=')?;
        (k == name && !v.is_empty()).then_some(v)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn attributes() {
        let c = set(DEVICE, "v1.x", 10);
        for want in [
            "__Host-",
            "Path=/",
            "Secure",
            "HttpOnly",
            "SameSite=Strict",
            "Max-Age=10",
        ] {
            assert!(c.contains(want), "{want} missing from {c}");
        }
        assert!(!c.contains("Domain"), "__Host- cookies carry no Domain");
        assert!(clear(DEVICE).contains("Max-Age=0"));
    }

    #[test]
    fn reading() {
        let h = "a=1; __Host-mh_device=v1.abc; __Host-mh_pair=";
        assert_eq!(read(h, DEVICE), Some("v1.abc"));
        assert_eq!(read(h, PAIR), None, "an empty value is no cookie");
        assert_eq!(read(h, PERSON), None);
    }
}
