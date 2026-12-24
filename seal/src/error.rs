use std::fmt;

/// Why something could not be done. [`Error::code`] is what the apps act on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Error {
    /// A person or device id that can't be used.
    BadId,
    /// The bytes are not what they should be, or were changed on the way.
    Damaged,
    /// Written by a version or cipher suite this one doesn't know.
    UnknownFormat,
    /// The device is not in the family's group yet.
    NotJoined,
    /// The device was removed. It starts again as a new device.
    Removed,
    /// The device is already in a group.
    AlreadyJoined,
    /// The invitation is to another family's group.
    WrongFamily,
    /// A device with that id is already in the group.
    AlreadyIn,
    /// No device with that id is in the group.
    NoSuchDevice,
    /// A change of this device waits to be confirmed or discarded.
    ChangeWaiting,
    /// There is no change to confirm.
    NoChange,
    /// Changes to the group are missing. Apply those first.
    Behind,
    /// The change is from before now. This device already has it, or lost to it.
    Old,
    /// The message can't be opened here: opened before, from before this device
    /// joined, too old, or changed on the way.
    CannotOpen,
    /// More text than a message holds.
    TooLong,
    /// The change does something the family's devices never do.
    NotAllowed,
    /// The library failed. The text is for a developer and holds no message.
    Internal(String),
}

impl Error {
    pub fn code(&self) -> &'static str {
        match self {
            Self::BadId => "bad_id",
            Self::Damaged => "damaged",
            Self::UnknownFormat => "unknown_format",
            Self::NotJoined => "not_joined",
            Self::Removed => "removed",
            Self::AlreadyJoined => "already_joined",
            Self::WrongFamily => "wrong_family",
            Self::AlreadyIn => "already_in",
            Self::NoSuchDevice => "no_such_device",
            Self::ChangeWaiting => "change_waiting",
            Self::NoChange => "no_change",
            Self::Behind => "behind",
            Self::Old => "old",
            Self::CannotOpen => "cannot_open",
            Self::TooLong => "too_long",
            Self::NotAllowed => "not_allowed",
            Self::Internal(_) => "internal",
        }
    }
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Internal(why) => write!(f, "internal: {why}"),
            other => f.write_str(other.code()),
        }
    }
}

impl std::error::Error for Error {}

pub type Result<T> = std::result::Result<T, Error>;

pub(crate) fn internal<E: fmt::Debug>(e: E) -> Error {
    Error::Internal(format!("{e:?}"))
}
