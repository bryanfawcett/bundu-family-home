use openmls::prelude::{
    tls_codec::{DeserializeBytes, Serialize},
    *,
};
use openmls_basic_credential::SignatureKeyPair;
use openmls_libcrux_crypto::Provider;
use openmls_traits::{OpenMlsProvider, crypto::OpenMlsCrypto, types::HashType};

use crate::error::{Error, Result, internal};
use crate::format::{Reader, Writer, parse_text, seal_text};

pub(crate) const SUITE: Ciphersuite = Ciphersuite::MLS_128_MLKEM768X25519_AES128GCM_SHA256_Ed25519;

/// The most text a message holds: 2,000 characters, the chat's own limit, of
/// at most three bytes each, with room to spare. Sealed, it stays under the
/// 10,000 characters a message may have on the server.
pub const MAX_TEXT_BYTES: usize = 6_400;

/// Sealed messages are filled up to a multiple of this, so their length says
/// little about the text.
const PADDING: usize = 256;
/// A message sealed just before a change arrives just after it. This many
/// changes back can still be opened.
const PAST_EPOCHS: usize = 5;
/// How far out of order one device's messages may be opened, and how many may
/// be skipped at once.
const OUT_OF_ORDER: u32 = 200;
const SKIPPED: u32 = 10_000;

const STATE_VERSION: u8 = 1;
const MAX_ID: usize = 100;

/// Letters and digits nobody mixes up when they read them out: no I, L, O, U.
const CODE_LETTERS: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/// One device of one person. Both are ids, never names: anyone who can read the
/// server's list of devices can read them.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct Member {
    pub person: String,
    pub device: String,
}

impl Member {
    fn new(person: &str, device: &str) -> Result<Self> {
        let ok = |id: &str| {
            !id.is_empty()
                && id.len() <= MAX_ID
                && id
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
        };
        if !ok(person) || !ok(device) {
            return Err(Error::BadId);
        }
        Ok(Self {
            person: person.into(),
            device: device.into(),
        })
    }
    fn credential(&self) -> Credential {
        BasicCredential::new(format!("{}/{}", self.person, self.device).into_bytes()).into()
    }
    fn of(credential: &Credential) -> Result<Self> {
        let text = std::str::from_utf8(credential.serialized_content());
        let (person, device) = text
            .ok()
            .and_then(|t| t.split_once('/'))
            .ok_or(Error::BadId)?;
        Self::new(person, device)
    }
}

/// A change to who is in the group. It counts only once the server has put it
/// next in line: then [`Device::confirm`], otherwise [`Device::discard`].
#[derive(Debug)]
pub struct Change {
    /// The epoch the change was made in. The server takes one per epoch.
    pub epoch: u64,
    /// For the devices already in the group.
    pub commit: Vec<u8>,
    /// For the devices that were added, if any.
    pub welcome: Option<Vec<u8>>,
}

/// What a change did, to show the family.
#[derive(Debug, PartialEq, Eq)]
pub struct Applied {
    pub by: Member,
    pub added: Vec<Member>,
    pub removed: Vec<Member>,
    /// This device is out, and reads nothing from here on.
    pub removed_me: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Opened {
    pub from: Member,
    pub text: String,
}

pub struct Device {
    provider: Provider,
    signer: SignatureKeyPair,
    me: Member,
    group: Option<MlsGroup>,
    /// The change this device sent and has no answer on yet.
    waiting: Option<Vec<u8>>,
}

fn capabilities() -> Capabilities {
    Capabilities::builder()
        .ciphersuites(vec![SUITE])
        .credentials(vec![CredentialType::Basic])
        .build()
}

fn ratchet() -> SenderRatchetConfiguration {
    SenderRatchetConfiguration::new(OUT_OF_ORDER, SKIPPED)
}

fn short_code(crypto: &impl OpenMlsCrypto, bytes: &[u8]) -> Result<String> {
    let hash = crypto.hash(HashType::Sha2_256, bytes).map_err(internal)?;
    let first = hash.first_chunk::<8>().ok_or(Error::Damaged)?;
    let mut bits = u64::from_be_bytes(*first);
    let mut code = String::with_capacity(14);
    for i in 0..12 {
        if i > 0 && i % 4 == 0 {
            code.push('-');
        }
        code.push(CODE_LETTERS[(bits >> 59) as usize] as char);
        bits <<= 5;
    }
    Ok(code)
}

/// The code of a device that asks to be let in, from its key package. The
/// device shows the same one. If they match, nobody swapped the keys on the way.
pub fn code_of(key_package: &[u8]) -> Result<String> {
    short_code(Provider::new().map_err(internal)?.crypto(), key_package)
}

/// Whose key package it is, by its own word. Compare it with who asked.
pub fn owner_of(key_package: &[u8]) -> Result<Member> {
    let provider = Provider::new().map_err(internal)?;
    let package = read_package(provider.crypto(), key_package)?;
    Member::of(package.leaf_node().credential())
}

fn read_package(crypto: &impl OpenMlsCrypto, bytes: &[u8]) -> Result<KeyPackage> {
    KeyPackageIn::tls_deserialize_exact_bytes(bytes)
        .map_err(|_| Error::Damaged)?
        .validate(crypto, ProtocolVersion::Mls10)
        .map_err(|_| Error::Damaged)
}

impl Device {
    /// A new device with new keys, in no group yet.
    pub fn new(person: &str, device: &str) -> Result<Self> {
        let me = Member::new(person, device)?;
        let provider = Provider::new().map_err(internal)?;
        let signer = SignatureKeyPair::new(SUITE.signature_algorithm()).map_err(internal)?;
        signer.store(provider.storage()).map_err(internal)?;
        Ok(Self {
            provider,
            signer,
            me,
            group: None,
            waiting: None,
        })
    }

    pub fn me(&self) -> &Member {
        &self.me
    }

    fn credential(&self) -> CredentialWithKey {
        CredentialWithKey {
            credential: self.me.credential(),
            signature_key: self.signer.public().into(),
        }
    }

    /// What a device publishes to be let in: public keys only. Works once, for
    /// about three months.
    pub fn key_package(&self) -> Result<Vec<u8>> {
        KeyPackage::builder()
            .leaf_node_capabilities(capabilities())
            .build(SUITE, &self.provider, &self.signer, self.credential())
            .map_err(internal)?
            .key_package()
            .tls_serialize_detached()
            .map_err(internal)
    }

    /// Starts the family's group, with this device alone in it.
    pub fn create(&mut self, family: &str) -> Result<()> {
        self.create_with(family, Lifetime::default())
    }

    fn create_with(&mut self, family: &str, lifetime: Lifetime) -> Result<()> {
        if self.group.is_some() {
            return Err(Error::AlreadyJoined);
        }
        let config = MlsGroupCreateConfig::builder()
            .ciphersuite(SUITE)
            .capabilities(capabilities())
            .lifetime(lifetime)
            .use_ratchet_tree_extension(true)
            .padding_size(PADDING)
            .max_past_epochs(PAST_EPOCHS)
            .sender_ratchet_configuration(ratchet())
            .build();
        let group = MlsGroup::new_with_group_id(
            &self.provider,
            &self.signer,
            &config,
            GroupId::from_slice(family.as_bytes()),
            self.credential(),
        );
        self.group = Some(group.map_err(internal)?);
        Ok(())
    }

    /// Joins with the welcome made for this device.
    pub fn join(&mut self, family: &str, welcome: &[u8]) -> Result<()> {
        if self.group.is_some() {
            return Err(Error::AlreadyJoined);
        }
        let message =
            MlsMessageIn::tls_deserialize_exact_bytes(welcome).map_err(|_| Error::Damaged)?;
        let MlsMessageBodyIn::Welcome(welcome) = message.extract() else {
            return Err(Error::Damaged);
        };
        let config = MlsGroupJoinConfig::builder()
            .use_ratchet_tree_extension(true)
            .padding_size(PADDING)
            .max_past_epochs(PAST_EPOCHS)
            .sender_ratchet_configuration(ratchet())
            .build();
        // The device that adds someone checks that their keys are still valid.
        // The ones already in were checked back then: a TV that has been in for
        // half a year must not keep a new phone out.
        let staged = StagedWelcome::build_from_welcome(&self.provider, &config, welcome)
            .map_err(|_| Error::Damaged)?
            .skip_lifetime_validation()
            .build()
            .map_err(|_| Error::Damaged)?;
        if staged.group_context().group_id().as_slice() != family.as_bytes() {
            return Err(Error::WrongFamily);
        }
        self.group = Some(staged.into_group(&self.provider).map_err(internal)?);
        Ok(())
    }

    fn group(&self) -> Result<&MlsGroup> {
        let group = self.group.as_ref().ok_or(Error::NotJoined)?;
        if !group.is_active() {
            return Err(Error::Removed);
        }
        Ok(group)
    }

    /// The group, when this device may send in it.
    fn ready(&self) -> Result<&MlsGroup> {
        let group = self.group()?;
        if self.waiting.is_some() {
            return Err(Error::ChangeWaiting);
        }
        Ok(group)
    }

    /// The group, the keys and the signer, borrowed one by one.
    fn parts(&mut self) -> Result<(&mut MlsGroup, &Provider, &SignatureKeyPair)> {
        let group = self.group.as_mut().ok_or(Error::NotJoined)?;
        Ok((group, &self.provider, &self.signer))
    }

    pub fn is_in(&self) -> bool {
        self.group().is_ok()
    }

    /// How many changes the group has had.
    pub fn epoch(&self) -> Result<u64> {
        Ok(self.group()?.epoch().as_u64())
    }

    pub fn members(&self) -> Result<Vec<Member>> {
        let mut members = self
            .group()?
            .members()
            .map(|m| Member::of(&m.credential))
            .collect::<Result<Vec<_>>>()?;
        members.sort();
        Ok(members)
    }

    /// The same on every device of the group between two changes, and on no
    /// other. A new device compares it to know it joined the real family.
    pub fn family_code(&self) -> Result<String> {
        let secret = self.group()?.epoch_authenticator().as_slice();
        short_code(self.provider.crypto(), secret)
    }

    /// Lets devices in. Compare [`code_of`] with each device first.
    pub fn add(&mut self, key_packages: &[Vec<u8>]) -> Result<Change> {
        self.ready()?;
        let mut ids = self.members()?;
        let mut checked = Vec::with_capacity(key_packages.len());
        for bytes in key_packages {
            let package = read_package(self.provider.crypto(), bytes)?;
            let who = Member::of(package.leaf_node().credential())?;
            if ids.contains(&who) {
                return Err(Error::AlreadyIn);
            }
            ids.push(who);
            checked.push(package);
        }
        if checked.is_empty() {
            return Err(Error::NoSuchDevice);
        }
        let (group, provider, signer) = self.parts()?;
        let epoch = group.epoch().as_u64();
        let (commit, welcome, _) = group
            .add_members(provider, signer, &checked)
            .map_err(internal)?;
        self.sent(epoch, commit, Some(welcome))
    }

    /// Takes devices out. They read nothing written after it. A device can't
    /// take itself out.
    pub fn remove(&mut self, devices: &[Member]) -> Result<Change> {
        let group = self.ready()?;
        if devices.contains(&self.me) {
            return Err(Error::NotAllowed);
        }
        let mut found = Vec::with_capacity(devices.len());
        for who in devices {
            let credential = who.credential();
            let member = group.members().find(|m| m.credential == credential);
            found.push(member.ok_or(Error::NoSuchDevice)?.index);
        }
        if found.is_empty() {
            return Err(Error::NoSuchDevice);
        }
        let (group, provider, signer) = self.parts()?;
        let epoch = group.epoch().as_u64();
        let (commit, welcome, _) = group
            .remove_members(provider, signer, &found)
            .map_err(internal)?;
        self.sent(epoch, commit, welcome)
    }

    /// New keys for this device. Once in a while, so that someone who once
    /// copied them is shut out again.
    pub fn renew(&mut self) -> Result<Change> {
        self.ready()?;
        let (group, provider, signer) = self.parts()?;
        let epoch = group.epoch().as_u64();
        let commit = group
            .self_update(provider, signer, LeafNodeParameters::default())
            .map_err(internal)?
            .into_commit();
        self.sent(epoch, commit, None)
    }

    fn sent(
        &mut self,
        epoch: u64,
        commit: MlsMessageOut,
        welcome: Option<MlsMessageOut>,
    ) -> Result<Change> {
        let commit = commit.tls_serialize_detached().map_err(internal)?;
        let welcome = welcome
            .map(|w| w.tls_serialize_detached().map_err(internal))
            .transpose()?;
        self.waiting = Some(commit.clone());
        Ok(Change {
            epoch,
            commit,
            welcome,
        })
    }

    /// The change this device sent and has no answer on, to send once more
    /// after a restart.
    pub fn waiting(&self) -> Option<&[u8]> {
        self.waiting.as_deref()
    }

    /// The server took this device's change.
    pub fn confirm(&mut self) -> Result<Applied> {
        if self.waiting.is_none() {
            return Err(Error::NoChange);
        }
        let me = self.me.clone();
        let (group, provider, _) = self.parts()?;
        let staged = group.pending_commit().ok_or(Error::NoChange)?;
        let applied = describe(group, staged, me)?;
        group.merge_pending_commit(provider).map_err(internal)?;
        self.waiting = None;
        Ok(applied)
    }

    /// The server took another change first. Apply that one and try again.
    pub fn discard(&mut self) -> Result<()> {
        self.waiting = None;
        let (group, provider, _) = self.parts()?;
        group
            .clear_pending_commit(provider.storage())
            .map_err(internal)
    }

    /// Follows a change from the server's list. Give them in order. A change of
    /// this device that waits is confirmed when it comes by, and given up when
    /// another one was first.
    pub fn apply(&mut self, commit: &[u8]) -> Result<Applied> {
        if self.waiting.as_deref() == Some(commit) {
            return self.confirm();
        }
        let now = self.group()?.epoch().as_u64();
        let message = protocol_message(commit)?;
        if message.content_type() != ContentType::Commit {
            return Err(Error::NotAllowed);
        }
        check_order(message.epoch().as_u64(), now)?;
        let (group, provider, _) = self.parts()?;
        let processed = group
            .process_message(provider, message)
            .map_err(|_| Error::Damaged)?;
        if !matches!(processed.sender(), Sender::Member(_)) {
            return Err(Error::NotAllowed);
        }
        let by = Member::of(processed.credential())?;
        let ProcessedMessageContent::StagedCommitMessage(staged) = processed.into_content() else {
            return Err(Error::NotAllowed);
        };
        let applied = describe(group, &staged, by)?;
        if self.waiting.is_some() {
            self.discard()?;
        }
        let (group, provider, _) = self.parts()?;
        group
            .merge_staged_commit(provider, *staged)
            .map_err(internal)?;
        Ok(applied)
    }

    /// Seals a message for everyone in the group. Save the device before you
    /// send it.
    pub fn seal(&mut self, text: &str) -> Result<String> {
        self.ready()?;
        if text.len() > MAX_TEXT_BYTES {
            return Err(Error::TooLong);
        }
        let (group, provider, signer) = self.parts()?;
        let epoch = group.epoch().as_u64();
        let message = group
            .create_message(provider, signer, text.as_bytes())
            .map_err(internal)?
            .tls_serialize_detached()
            .map_err(internal)?;
        Ok(seal_text(SUITE.into(), epoch, &message))
    }

    /// Opens a message. It opens once: keep the text on the device. A device
    /// can't open its own messages, so it keeps those when it sends them.
    pub fn open(&mut self, sealed: &str) -> Result<Opened> {
        let (_, bytes) = parse_text(SUITE.into(), sealed)?;
        let now = self.group()?.epoch().as_u64();
        let message = protocol_message(&bytes)?;
        if message.content_type() != ContentType::Application {
            return Err(Error::NotAllowed);
        }
        if message.epoch().as_u64() > now {
            return Err(Error::Behind);
        }
        let (group, provider, _) = self.parts()?;
        let processed = group
            .process_message(provider, message)
            .map_err(|_| Error::CannotOpen)?;
        let from = Member::of(processed.credential())?;
        let ProcessedMessageContent::ApplicationMessage(content) = processed.into_content() else {
            return Err(Error::NotAllowed);
        };
        let text = String::from_utf8(content.into_bytes()).map_err(|_| Error::Damaged)?;
        Ok(Opened { from, text })
    }

    /// Everything the device needs to go on after a restart. It holds the
    /// secret keys, so it never leaves the device.
    pub fn save(&self) -> Result<Vec<u8>> {
        let mut out = Writer::new(STATE_VERSION);
        out.part(&u16::from(SUITE).to_be_bytes());
        out.part(self.me.person.as_bytes());
        out.part(self.me.device.as_bytes());
        out.part(self.signer.public());
        out.part(
            self.group
                .as_ref()
                .map_or(&[][..], |g| g.group_id().as_slice()),
        );
        out.part(self.waiting.as_deref().unwrap_or_default());
        let values = self.provider.storage().values.read().map_err(internal)?;
        for (key, value) in values.iter() {
            out.part(key);
            out.part(value);
        }
        Ok(out.done())
    }

    pub fn load(state: &[u8]) -> Result<Self> {
        let mut state = Reader::new(STATE_VERSION, state)?;
        if state.part()? != u16::from(SUITE).to_be_bytes() {
            return Err(Error::UnknownFormat);
        }
        let me = Member::new(&state.text()?, &state.text()?)?;
        let public = state.part()?;
        let family = state.part()?;
        let waiting = state.part()?;
        let provider = Provider::new().map_err(internal)?;
        {
            let mut values = provider.storage().values.write().map_err(internal)?;
            while !state.is_empty() {
                values.insert(state.part()?.to_vec(), state.part()?.to_vec());
            }
        }
        let signer =
            SignatureKeyPair::read(provider.storage(), public, SUITE.signature_algorithm())
                .ok_or(Error::Damaged)?;
        let group = if family.is_empty() {
            None
        } else {
            let group = MlsGroup::load(provider.storage(), &GroupId::from_slice(family))
                .map_err(|_| Error::Damaged)?;
            Some(group.ok_or(Error::Damaged)?)
        };
        Ok(Self {
            provider,
            signer,
            me,
            group,
            waiting: (!waiting.is_empty()).then(|| waiting.to_vec()),
        })
    }
}

fn protocol_message(bytes: &[u8]) -> Result<ProtocolMessage> {
    MlsMessageIn::tls_deserialize_exact_bytes(bytes)
        .map_err(|_| Error::Damaged)?
        .try_into_protocol_message()
        .map_err(|_| Error::Damaged)
}

fn check_order(epoch: u64, now: u64) -> Result<()> {
    match epoch.cmp(&now) {
        std::cmp::Ordering::Less => Err(Error::Old),
        std::cmp::Ordering::Equal => Ok(()),
        std::cmp::Ordering::Greater => Err(Error::Behind),
    }
}

/// What a change does, and that it does nothing else. MLS leaves it to the app
/// whose name a device may carry: a device keeps the one it came in with, and
/// two devices never share one.
fn describe(group: &MlsGroup, staged: &StagedCommit, by: Member) -> Result<Applied> {
    let mut added = Vec::new();
    let mut removed = Vec::new();
    for proposal in staged.queued_proposals() {
        match proposal.proposal() {
            Proposal::Add(add) => {
                added.push(Member::of(add.key_package().leaf_node().credential())?);
            }
            Proposal::Remove(remove) => {
                let member = group.member(remove.removed()).ok_or(Error::NoSuchDevice)?;
                removed.push(Member::of(member)?);
            }
            _ => return Err(Error::NotAllowed),
        }
    }
    if let Some(leaf) = staged.update_path_leaf_node()
        && Member::of(leaf.credential())? != by
    {
        return Err(Error::NotAllowed);
    }
    let mut ids = group
        .members()
        .map(|m| Member::of(&m.credential))
        .collect::<Result<Vec<_>>>()?;
    ids.retain(|m| !removed.contains(m));
    for who in &added {
        if ids.contains(who) {
            return Err(Error::NotAllowed);
        }
        ids.push(who.clone());
    }
    Ok(Applied {
        by,
        added,
        removed,
        removed_me: staged.self_removed(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Made-up attacks and old keys need the parts the public functions guard.
    fn pair() -> (Device, Device) {
        let mut a = Device::new("rudo", "phone").unwrap();
        let mut b = Device::new("tino", "phone").unwrap();
        a.create("fam").unwrap();
        let change = a.add(&[b.key_package().unwrap()]).unwrap();
        a.confirm().unwrap();
        b.join("fam", &change.welcome.unwrap()).unwrap();
        (a, b)
    }

    #[test]
    fn a_device_that_has_been_in_for_long_does_not_keep_a_new_one_out() {
        let mut old = Device::new("rudo", "tv").unwrap();
        // Valid for one day in 1970.
        old.create_with("fam", Lifetime::init(0, 86_400)).unwrap();
        let mut new = Device::new("tino", "phone").unwrap();
        let change = old.add(&[new.key_package().unwrap()]).unwrap();
        old.confirm().unwrap();
        new.join("fam", &change.welcome.unwrap()).unwrap();
        let sealed = old.seal("welcome").unwrap();
        assert_eq!(new.open(&sealed).unwrap().text, "welcome");
    }

    #[test]
    fn a_device_cannot_take_another_name() {
        let (mut a, mut b) = pair();
        let stolen = CredentialWithKey {
            credential: Member::new("rudo", "phone").unwrap().credential(),
            signature_key: b.signer.public().into(),
        };
        let params = LeafNodeParameters::builder()
            .with_credential_with_key(stolen)
            .build();
        let (group, provider, signer) = b.parts().unwrap();
        let commit = group
            .self_update(provider, signer, params)
            .unwrap()
            .into_commit()
            .tls_serialize_detached()
            .unwrap();
        assert_eq!(a.apply(&commit), Err(Error::NotAllowed));
        assert_eq!(a.epoch().unwrap(), 1);
        // The group goes on without it.
        assert!(a.seal("still here").is_ok());
    }

    #[test]
    fn a_second_device_with_the_same_id_is_refused() {
        let (mut a, mut b) = pair();
        let twin = Device::new("rudo", "phone").unwrap();
        let package = twin.key_package().unwrap();
        assert_eq!(
            b.add(std::slice::from_ref(&package)).unwrap_err(),
            Error::AlreadyIn
        );
        // Someone who skips that check gets no further.
        let package = KeyPackageIn::tls_deserialize_exact_bytes(&package)
            .unwrap()
            .validate(b.provider.crypto(), ProtocolVersion::Mls10)
            .unwrap();
        let (group, provider, signer) = b.parts().unwrap();
        let (commit, _, _) = group.add_members(provider, signer, &[package]).unwrap();
        let commit = commit.tls_serialize_detached().unwrap();
        assert_eq!(a.apply(&commit), Err(Error::NotAllowed));
    }
}
