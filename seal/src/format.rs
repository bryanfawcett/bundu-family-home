//! What leaves the device: the text of a sealed message, and the saved state.

use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};

use crate::error::{Error, Result};

/// First part of every sealed message. The digit is the version of the format.
pub const PREFIX: &str = "sealed1";

/// A sealed message is text, so it fits where a message's text goes:
/// `sealed1.<cipher suite>.<epoch>.<message>`. The epoch says which changes to
/// the group a device needs first, so it can be read without opening it. It is
/// not secret, and the one inside the message is the one that counts.
pub fn seal_text(suite: u16, epoch: u64, message: &[u8]) -> String {
    format!(
        "{PREFIX}.{suite}.{epoch}.{}",
        URL_SAFE_NO_PAD.encode(message)
    )
}

pub fn parse_text(suite: u16, text: &str) -> Result<(u64, Vec<u8>)> {
    let mut parts = text.split('.');
    if parts.next() != Some(PREFIX) {
        return Err(Error::UnknownFormat);
    }
    let theirs: u16 = parts
        .next()
        .and_then(|p| p.parse().ok())
        .ok_or(Error::Damaged)?;
    if theirs != suite {
        return Err(Error::UnknownFormat);
    }
    let epoch = parts
        .next()
        .and_then(|p| p.parse().ok())
        .ok_or(Error::Damaged)?;
    let message = parts.next().ok_or(Error::Damaged)?;
    if parts.next().is_some() {
        return Err(Error::Damaged);
    }
    let message = URL_SAFE_NO_PAD
        .decode(message)
        .map_err(|_| Error::Damaged)?;
    Ok((epoch, message))
}

/// Saved state: a version byte, then each part with its length in front.
pub struct Writer(Vec<u8>);

impl Writer {
    pub fn new(version: u8) -> Self {
        Self(vec![version])
    }
    pub fn part(&mut self, bytes: &[u8]) {
        self.0.extend((bytes.len() as u64).to_be_bytes());
        self.0.extend(bytes);
    }
    pub fn done(self) -> Vec<u8> {
        self.0
    }
}

pub struct Reader<'a>(&'a [u8]);

impl<'a> Reader<'a> {
    pub fn new(version: u8, bytes: &'a [u8]) -> Result<Self> {
        match bytes.split_first() {
            Some((v, rest)) if *v == version => Ok(Self(rest)),
            Some(_) => Err(Error::UnknownFormat),
            None => Err(Error::Damaged),
        }
    }
    pub fn part(&mut self) -> Result<&'a [u8]> {
        let (len, rest) = self.0.split_first_chunk::<8>().ok_or(Error::Damaged)?;
        let len = usize::try_from(u64::from_be_bytes(*len)).map_err(|_| Error::Damaged)?;
        let (part, rest) = rest.split_at_checked(len).ok_or(Error::Damaged)?;
        self.0 = rest;
        Ok(part)
    }
    pub fn text(&mut self) -> Result<String> {
        String::from_utf8(self.part()?.to_vec()).map_err(|_| Error::Damaged)
    }
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
}
