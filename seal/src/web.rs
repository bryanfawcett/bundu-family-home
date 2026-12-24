//! The same library for the website. Errors are the codes of [`crate::Error`].
use wasm_bindgen::prelude::*;

use crate::device::{self, Applied, Member};

type Out<T> = Result<T, JsError>;

fn failed(e: crate::Error) -> JsError {
    JsError::new(&e.to_string())
}

fn names(members: Vec<Member>) -> Vec<String> {
    members
        .into_iter()
        .map(|m| format!("{}/{}", m.person, m.device))
        .collect()
}

#[wasm_bindgen(getter_with_clone)]
pub struct Change {
    pub epoch: f64,
    pub commit: Vec<u8>,
    pub welcome: Option<Vec<u8>>,
}

/// Devices are `person/device`.
#[wasm_bindgen(getter_with_clone)]
pub struct Followed {
    pub by: String,
    pub added: Vec<String>,
    pub removed: Vec<String>,
    #[wasm_bindgen(js_name = removedMe)]
    pub removed_me: bool,
}

#[wasm_bindgen(getter_with_clone)]
pub struct Message {
    pub person: String,
    pub device: String,
    pub text: String,
}

impl From<device::Change> for Change {
    fn from(c: device::Change) -> Self {
        Self {
            epoch: c.epoch as f64,
            commit: c.commit,
            welcome: c.welcome,
        }
    }
}

impl From<Applied> for Followed {
    fn from(a: Applied) -> Self {
        Self {
            by: names(vec![a.by]).remove(0),
            added: names(a.added),
            removed: names(a.removed),
            removed_me: a.removed_me,
        }
    }
}

#[wasm_bindgen]
pub struct SealDevice(device::Device);

#[wasm_bindgen]
impl SealDevice {
    #[wasm_bindgen(constructor)]
    pub fn new(person: &str, device: &str) -> Out<SealDevice> {
        device::Device::new(person, device)
            .map(Self)
            .map_err(failed)
    }
    pub fn load(state: &[u8]) -> Out<SealDevice> {
        device::Device::load(state).map(Self).map_err(failed)
    }
    pub fn save(&self) -> Out<Vec<u8>> {
        self.0.save().map_err(failed)
    }
    #[wasm_bindgen(js_name = keyPackage)]
    pub fn key_package(&self) -> Out<Vec<u8>> {
        self.0.key_package().map_err(failed)
    }
    pub fn create(&mut self, family: &str) -> Out<()> {
        self.0.create(family).map_err(failed)
    }
    pub fn join(&mut self, family: &str, welcome: &[u8]) -> Out<()> {
        self.0.join(family, welcome).map_err(failed)
    }
    #[wasm_bindgen(js_name = isIn)]
    pub fn is_in(&self) -> bool {
        self.0.is_in()
    }
    pub fn epoch(&self) -> Out<f64> {
        self.0.epoch().map(|e| e as f64).map_err(failed)
    }
    pub fn members(&self) -> Out<Vec<String>> {
        self.0.members().map(names).map_err(failed)
    }
    #[wasm_bindgen(js_name = familyCode)]
    pub fn family_code(&self) -> Out<String> {
        self.0.family_code().map_err(failed)
    }
    pub fn add(&mut self, key_packages: Vec<js_sys::Uint8Array>) -> Out<Change> {
        let packages: Vec<_> = key_packages.iter().map(|p| p.to_vec()).collect();
        self.0.add(&packages).map(Change::from).map_err(failed)
    }
    /// Devices as `person/device`.
    pub fn remove(&mut self, devices: Vec<String>) -> Out<Change> {
        let devices = devices
            .iter()
            .map(|d| {
                let (person, device) = d.split_once('/')?;
                Some(Member {
                    person: person.into(),
                    device: device.into(),
                })
            })
            .collect::<Option<Vec<_>>>()
            .ok_or_else(|| failed(crate::Error::BadId))?;
        self.0.remove(&devices).map(Change::from).map_err(failed)
    }
    pub fn renew(&mut self) -> Out<Change> {
        self.0.renew().map(Change::from).map_err(failed)
    }
    pub fn waiting(&self) -> Option<Vec<u8>> {
        self.0.waiting().map(<[u8]>::to_vec)
    }
    pub fn confirm(&mut self) -> Out<Followed> {
        self.0.confirm().map(Followed::from).map_err(failed)
    }
    pub fn discard(&mut self) -> Out<()> {
        self.0.discard().map_err(failed)
    }
    pub fn apply(&mut self, commit: &[u8]) -> Out<Followed> {
        self.0.apply(commit).map(Followed::from).map_err(failed)
    }
    pub fn seal(&mut self, text: &str) -> Out<String> {
        self.0.seal(text).map_err(failed)
    }
    pub fn open(&mut self, sealed: &str) -> Out<Message> {
        let opened = self.0.open(sealed).map_err(failed)?;
        Ok(Message {
            person: opened.from.person,
            device: opened.from.device,
            text: opened.text,
        })
    }
}

#[wasm_bindgen(js_name = codeOf)]
pub fn code_of(key_package: &[u8]) -> Out<String> {
    crate::code_of(key_package).map_err(failed)
}

/// `person/device`.
#[wasm_bindgen(js_name = ownerOf)]
pub fn owner_of(key_package: &[u8]) -> Out<String> {
    let owner = crate::owner_of(key_package).map_err(failed)?;
    Ok(names(vec![owner]).remove(0))
}

#[wasm_bindgen(js_name = epochOf)]
pub fn epoch_of(sealed: &str) -> Out<f64> {
    crate::epoch_of(sealed).map(|e| e as f64).map_err(failed)
}

#[wasm_bindgen(js_name = isSealed)]
pub fn is_sealed(text: &str) -> bool {
    crate::is_sealed(text)
}
