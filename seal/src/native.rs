//! The same library for the phone, tablet and Apple TV apps.
//!
//! One function takes a request and gives an answer, both JSON, so the Swift
//! and Kotlin around it hold no logic. What each request does is in
//! `tv/src/seal/native.ts`, which offers the same calls as the website's copy.
//! Bytes are base64. An answer is `{"ok": …}` or `{"error": "<code>"}`.
use std::collections::HashMap;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::{Mutex, MutexGuard, PoisonError};

use base64::{Engine, engine::general_purpose::STANDARD as BASE64};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::device::{Applied, Change, Device, Member};
use crate::{Error, Result};

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "camelCase")]
enum Request {
    New { person: String, name: String },
    Load { state: String },
    CodeOf { bytes: String },
    OwnerOf { bytes: String },
    EpochOf { text: String },
    With { device: u64, act: Act },
    Free { device: u64 },
}

/// What is done with a device that is already open.
#[derive(Deserialize)]
#[serde(tag = "do", rename_all = "camelCase")]
enum Act {
    Save,
    KeyPackage,
    Create { family: String },
    Join { family: String, bytes: String },
    IsIn,
    Epoch,
    Members,
    FamilyCode,
    Add { packages: Vec<String> },
    Remove { devices: Vec<String> },
    Renew,
    Waiting,
    Confirm,
    Discard,
    Apply { bytes: String },
    Seal { text: String },
    Open { text: String },
}

#[derive(Default)]
struct Open {
    last: u64,
    devices: HashMap<u64, Device>,
}

static OPEN: Mutex<Option<Open>> = Mutex::new(None);

fn open() -> MutexGuard<'static, Option<Open>> {
    OPEN.lock().unwrap_or_else(PoisonError::into_inner)
}

fn keep(device: Device) -> Value {
    let mut open = open();
    let open = open.get_or_insert_with(Open::default);
    open.last += 1;
    open.devices.insert(open.last, device);
    open.last.into()
}

/// Answers one request. It never panics: that would end the app.
pub fn call(request: &str) -> String {
    let answer = catch_unwind(AssertUnwindSafe(|| run(request)))
        .unwrap_or_else(|_| Err(Error::Internal("panic".into())));
    match answer {
        Ok(value) => json!({ "ok": value }),
        Err(e) => json!({ "error": e.to_string() }),
    }
    .to_string()
}

fn run(request: &str) -> Result<Value> {
    // The reason could repeat a part of the request, which may be a message.
    let request =
        serde_json::from_str(request).map_err(|_| Error::Internal("not a request".into()))?;
    Ok(match request {
        Request::New { person, name } => keep(Device::new(&person, &name)?),
        Request::Load { state } => keep(Device::load(&bytes(&state)?)?),
        Request::CodeOf { bytes: b } => crate::code_of(&bytes(&b)?)?.into(),
        Request::OwnerOf { bytes: b } => name(&crate::owner_of(&bytes(&b)?)?).into(),
        Request::EpochOf { text } => crate::epoch_of(&text)?.into(),
        Request::Free { device } => {
            if let Some(open) = open().as_mut() {
                open.devices.remove(&device);
            }
            Value::Null
        }
        Request::With { device, act } => {
            // Out of the list while it works, so a device that failed halfway
            // through a panic is gone and the app loads its last saved state.
            let mut found = open()
                .as_mut()
                .and_then(|open| open.devices.remove(&device))
                .ok_or_else(|| Error::Internal("no such device".into()))?;
            let answer = act.on(&mut found);
            if let Some(open) = open().as_mut() {
                open.devices.insert(device, found);
            }
            answer?
        }
    })
}

impl Act {
    fn on(self, device: &mut Device) -> Result<Value> {
        Ok(match self {
            Self::Save => text(&device.save()?).into(),
            Self::KeyPackage => text(&device.key_package()?).into(),
            Self::Create { family } => done(device.create(&family)?),
            Self::Join { family, bytes: b } => done(device.join(&family, &bytes(&b)?)?),
            Self::IsIn => device.is_in().into(),
            Self::Epoch => device.epoch()?.into(),
            Self::Members => names(&device.members()?),
            Self::FamilyCode => device.family_code()?.into(),
            Self::Add { packages } => {
                let packages = packages
                    .iter()
                    .map(|p| bytes(p))
                    .collect::<Result<Vec<_>>>()?;
                change(device.add(&packages)?)
            }
            Self::Remove { devices } => {
                let devices = devices
                    .iter()
                    .map(|d| member(d))
                    .collect::<Result<Vec<_>>>()?;
                change(device.remove(&devices)?)
            }
            Self::Renew => change(device.renew()?),
            Self::Waiting => device.waiting().map(text).into(),
            Self::Confirm => followed(&device.confirm()?),
            Self::Discard => done(device.discard()?),
            Self::Apply { bytes: b } => followed(&device.apply(&bytes(&b)?)?),
            Self::Seal { text } => device.seal(&text)?.into(),
            Self::Open { text } => {
                let opened = device.open(&text)?;
                json!({
                    "person": opened.from.person,
                    "device": opened.from.device,
                    "text": opened.text,
                })
            }
        })
    }
}

fn done((): ()) -> Value {
    Value::Null
}

fn text(bytes: &[u8]) -> String {
    BASE64.encode(bytes)
}

fn bytes(text: &str) -> Result<Vec<u8>> {
    BASE64.decode(text).map_err(|_| Error::Damaged)
}

fn name(member: &Member) -> String {
    format!("{}/{}", member.person, member.device)
}

fn names(members: &[Member]) -> Value {
    members.iter().map(name).collect()
}

fn member(name: &str) -> Result<Member> {
    let (person, device) = name.split_once('/').ok_or(Error::BadId)?;
    Ok(Member {
        person: person.into(),
        device: device.into(),
    })
}

fn change(change: Change) -> Value {
    json!({
        "epoch": change.epoch,
        "commit": text(&change.commit),
        "welcome": change.welcome.as_deref().map(text),
    })
}

fn followed(applied: &Applied) -> Value {
    json!({
        "by": name(&applied.by),
        "added": names(&applied.added),
        "removed": names(&applied.removed),
        "removedMe": applied.removed_me,
    })
}

/// How Swift reaches [`call`]. See `tv/modules/family-seal/ios`.
#[cfg(target_vendor = "apple")]
mod apple {
    use std::ffi::{CStr, CString, c_char};

    /// # Safety
    /// `request` is null or a text that ends in a zero, and stays while this
    /// runs. The answer is given back to [`family_seal_free`] once.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn family_seal_call(request: *const c_char) -> *mut c_char {
        let request = if request.is_null() {
            ""
        } else {
            // SAFETY: the caller promises it.
            unsafe { CStr::from_ptr(request) }.to_str().unwrap_or("")
        };
        // JSON writes a zero as \u0000, so there is none in the way.
        CString::new(super::call(request))
            .unwrap_or_default()
            .into_raw()
    }

    /// # Safety
    /// `answer` came from [`family_seal_call`] and is not used again.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn family_seal_free(answer: *mut c_char) {
        if !answer.is_null() {
            // SAFETY: the caller promises it.
            drop(unsafe { CString::from_raw(answer) });
        }
    }
}

/// How Kotlin reaches [`call`]. See `tv/modules/family-seal/android`.
#[cfg(target_os = "android")]
mod android {
    use jni::{EnvUnowned, errors::ThrowRuntimeExAndDefault, objects::JClass, objects::JString};

    #[unsafe(no_mangle)]
    pub extern "system" fn Java_family_bundu_seal_FamilySealCore_call<'a>(
        mut env: EnvUnowned<'a>,
        _class: JClass<'a>,
        request: JString<'a>,
    ) -> JString<'a> {
        env.with_env(|env| -> jni::errors::Result<_> {
            let request = request.try_to_string(env)?;
            JString::from_str(env, super::call(&request))
        })
        .resolve::<ThrowRuntimeExAndDefault>()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ask(request: Value) -> Value {
        serde_json::from_str(&call(&request.to_string())).unwrap()
    }
    fn ok(request: Value) -> Value {
        let answer = ask(request);
        assert!(answer.get("ok").is_some(), "{answer}");
        answer["ok"].clone()
    }
    fn with(device: &Value, act: Value) -> Value {
        ok(json!({ "op": "with", "device": device, "act": act }))
    }

    #[test]
    fn two_apps_talk_and_a_saved_device_goes_on() {
        let a = ok(json!({ "op": "new", "person": "rudo", "name": "phone" }));
        let b = ok(json!({ "op": "new", "person": "tino", "name": "tablet" }));
        with(&a, json!({ "do": "create", "family": "fam" }));
        let keys = with(&b, json!({ "do": "keyPackage" }));
        assert_eq!(ok(json!({ "op": "ownerOf", "bytes": keys })), "tino/tablet");
        let change = with(&a, json!({ "do": "add", "packages": [keys] }));
        assert_eq!(change["epoch"], 0);
        assert_eq!(with(&a, json!({ "do": "waiting" })), change["commit"]);
        let followed = with(&a, json!({ "do": "confirm" }));
        assert_eq!(followed["added"], json!(["tino/tablet"]));
        with(
            &b,
            json!({ "do": "join", "family": "fam", "bytes": change["welcome"] }),
        );
        assert_eq!(
            with(&a, json!({ "do": "familyCode" })),
            with(&b, json!({ "do": "familyCode" }))
        );

        // A text with everything that JSON and the bridges could trip over.
        let said = "Mhoro \"shamwari\" 🎄\n\u{0}";
        let sealed = with(&a, json!({ "do": "seal", "text": said }));
        assert_eq!(ok(json!({ "op": "epochOf", "text": sealed })), 1);

        let state = with(&b, json!({ "do": "save" }));
        ok(json!({ "op": "free", "device": b }));
        let b = ok(json!({ "op": "load", "state": state }));
        let opened = with(&b, json!({ "do": "open", "text": sealed }));
        assert_eq!(opened["text"], said);
        assert_eq!(opened["person"], "rudo");

        let change = with(&a, json!({ "do": "remove", "devices": ["tino/tablet"] }));
        assert_eq!(change["welcome"], Value::Null);
        let followed = with(&b, json!({ "do": "apply", "bytes": change["commit"] }));
        assert_eq!(followed["removedMe"], true);
        assert_eq!(with(&b, json!({ "do": "isIn" })), false);
    }

    #[test]
    fn what_goes_wrong_has_the_same_code_as_on_the_website() {
        let a = ok(json!({ "op": "new", "person": "rudo", "name": "phone" }));
        let seal = json!({ "do": "seal", "text": "hi" });
        let answer = ask(json!({ "op": "with", "device": a, "act": seal }));
        assert_eq!(answer["error"], "not_joined");
        // It is still there after an error, and gone after it was let go.
        assert_eq!(with(&a, json!({ "do": "isIn" })), false);
        ok(json!({ "op": "free", "device": a }));
        let answer = ask(json!({ "op": "with", "device": a, "act": { "do": "isIn" } }));
        assert_eq!(answer["error"], "internal: no such device");
        let answer = ask(json!({ "op": "load", "state": "?" }));
        assert_eq!(answer["error"], "damaged");
        assert_eq!(
            serde_json::from_str::<Value>(&call("a secret")).unwrap()["error"],
            "internal: not a request"
        );
    }
}
