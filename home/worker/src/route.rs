//! Which handler a request goes to. Everything that is not the BFF or the
//! sign-in redirect is a static asset from the Astro build.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verb {
    Get,
    Head,
    Post,
    Put,
    Patch,
    Delete,
    Other,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Route {
    Health,
    PairStart,
    PairPoll,
    PairForget,
    DisplaySync,
    SignIn,
    Session,
    SignOut,
    Me,
    Households,
    Pairing(String),
    PairingApprove(String),
    PairingDeny(String),
    Devices,
    DeviceUpdate(String),
    DeviceRevoke(String),
    DeviceProfile(String),
    Asset,
    NotFound,
    MethodNotAllowed,
}

pub fn route(verb: Verb, path: &str) -> Route {
    use Route::*;
    use Verb::*;
    let parts: Vec<&str> = path.trim_end_matches('/').split('/').skip(1).collect();
    let api = parts.first() == Some(&"api");
    let r = match parts.as_slice() {
        ["api", "health"] => (Health, &[Get, Head][..]),
        ["api", "pair", "start"] => (PairStart, &[Post][..]),
        ["api", "pair", "poll"] => (PairPoll, &[Post][..]),
        ["api", "pair", "forget"] => (PairForget, &[Post][..]),
        ["api", "display", "sync"] => (DisplaySync, &[Post][..]),
        ["auth", "signin"] => (SignIn, &[Get][..]),
        ["api", "auth", "session"] => (Session, &[Post][..]),
        ["api", "auth", "signout"] => (SignOut, &[Post][..]),
        ["api", "me"] => (Me, &[Get][..]),
        ["api", "households"] => (Households, &[Get][..]),
        ["api", "pairings", code] => (Pairing(code.to_string()), &[Get][..]),
        ["api", "pairings", code, "approve"] => (PairingApprove(code.to_string()), &[Post][..]),
        ["api", "pairings", code, "deny"] => (PairingDeny(code.to_string()), &[Post][..]),
        ["api", "devices"] => (Devices, &[Get][..]),
        ["api", "devices", id] => (DeviceUpdate(id.to_string()), &[Patch][..]),
        ["api", "devices", id, "revoke"] => (DeviceRevoke(id.to_string()), &[Post][..]),
        ["api", "devices", id, "profile"] => (DeviceProfile(id.to_string()), &[Put][..]),
        _ if api => return NotFound,
        _ => (Asset, &[Get, Head][..]),
    };
    if r.1.contains(&verb) {
        r.0
    } else {
        MethodNotAllowed
    }
}

impl Route {
    /// Routes that change state: they must come from this origin.
    pub fn mutates(&self) -> bool {
        use Route::*;
        matches!(
            self,
            PairStart
                | PairPoll
                | PairForget
                | DisplaySync
                | Session
                | SignOut
                | PairingApprove(_)
                | PairingDeny(_)
                | DeviceUpdate(_)
                | DeviceRevoke(_)
                | DeviceProfile(_)
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn routes() {
        assert_eq!(route(Verb::Post, "/api/pair/start"), Route::PairStart);
        assert_eq!(route(Verb::Get, "/api/pair/start"), Route::MethodNotAllowed);
        assert_eq!(
            route(Verb::Get, "/api/pairings/KTQBHRMX"),
            Route::Pairing("KTQBHRMX".into())
        );
        assert_eq!(
            route(Verb::Post, "/api/pairings/KTQBHRMX/approve"),
            Route::PairingApprove("KTQBHRMX".into())
        );
        assert_eq!(
            route(Verb::Patch, "/api/devices/dev_1"),
            Route::DeviceUpdate("dev_1".into())
        );
        assert_eq!(
            route(Verb::Put, "/api/devices/dev_1/profile"),
            Route::DeviceProfile("dev_1".into())
        );
        assert_eq!(route(Verb::Get, "/api/nope"), Route::NotFound);
        assert_eq!(route(Verb::Get, "/display"), Route::Asset);
        assert_eq!(route(Verb::Get, "/_astro/x.css"), Route::Asset);
        assert_eq!(route(Verb::Post, "/display"), Route::MethodNotAllowed);
        assert_eq!(route(Verb::Get, "/auth/signin"), Route::SignIn);
        assert_eq!(route(Verb::Get, "/api/health/"), Route::Health);
    }

    #[test]
    fn mutation() {
        assert!(Route::PairPoll.mutates());
        assert!(!Route::Me.mutates());
    }
}
