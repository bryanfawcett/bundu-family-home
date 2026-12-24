//! A made-up family with made-up messages. Nothing here talks to a server.
use family_seal::{
    Applied, Device, Error, MAX_TEXT_BYTES, Member, code_of, epoch_of, is_sealed, owner_of,
};

const FAMILY: &str = "made-up-family";

fn device(person: &str, name: &str) -> Device {
    Device::new(person, name).unwrap()
}
fn id(person: &str, name: &str) -> Member {
    Member {
        person: person.into(),
        device: name.into(),
    }
}
/// Lets one device in and tells the others.
fn let_in(by: &mut Device, new: &mut Device, others: &mut [&mut Device]) {
    let change = by.add(&[new.key_package().unwrap()]).unwrap();
    for other in others {
        other.apply(&change.commit).unwrap();
    }
    by.confirm().unwrap();
    new.join(FAMILY, &change.welcome.unwrap()).unwrap();
}
/// Rudo's phone starts the group; Tino's phone and Rudo's TV join.
fn family() -> (Device, Device, Device) {
    let (mut rudo, mut tino, mut tv) = (
        device("rudo", "phone"),
        device("tino", "phone"),
        device("rudo", "tv"),
    );
    rudo.create(FAMILY).unwrap();
    let_in(&mut rudo, &mut tino, &mut []);
    let_in(&mut rudo, &mut tv, &mut [&mut tino]);
    (rudo, tino, tv)
}
/// The device as it is after its app was closed and opened again.
fn restarted(device: Device) -> Device {
    Device::load(&device.save().unwrap()).unwrap()
}

#[test]
fn everyone_reads_it_and_the_server_does_not() {
    let (mut rudo, mut tino, mut tv) = family();
    let sealed = rudo.seal("The mangoes are ripe").unwrap();
    assert!(is_sealed(&sealed));
    assert!(!sealed.contains("mango") && !sealed.contains("rudo"));
    let opened = tino.open(&sealed).unwrap();
    assert_eq!(opened.from, id("rudo", "phone"));
    assert_eq!(opened.text, "The mangoes are ripe");
    assert_eq!(tv.open(&sealed).unwrap().text, "The mangoes are ripe");
    let answer = tino.seal("Ndatenda! 🥭").unwrap();
    assert_eq!(rudo.open(&answer).unwrap().text, "Ndatenda! 🥭");
}

#[test]
fn a_changed_message_is_refused_and_the_real_one_still_opens() {
    let (mut rudo, mut tino, _) = family();
    let sealed = rudo.seal("hello").unwrap();
    let mut changed = sealed.clone().into_bytes();
    let at = changed.len() - 9;
    changed[at] = if changed[at] == b'A' { b'B' } else { b'A' };
    let changed = String::from_utf8(changed).unwrap();
    assert_eq!(tino.open(&changed), Err(Error::CannotOpen));
    assert_eq!(tino.open(&sealed).unwrap().text, "hello");
    // It opens once.
    assert_eq!(tino.open(&sealed), Err(Error::CannotOpen));
}

#[test]
fn text_that_is_not_ours_is_told_apart() {
    let (mut rudo, _, _) = family();
    assert!(!is_sealed("hello") && !is_sealed("sealed. with a kiss"));
    assert!(is_sealed("sealed2.99.1.AAAA"));
    assert_eq!(rudo.open("hello"), Err(Error::UnknownFormat));
    assert_eq!(rudo.open("sealed2.99.1.AAAA"), Err(Error::UnknownFormat));
    assert_eq!(rudo.open("sealed1.1.1.AAAA"), Err(Error::UnknownFormat));
    assert_eq!(rudo.open("sealed1.16.1.AAAA"), Err(Error::Damaged));
    assert_eq!(rudo.open("sealed1.16.1.%%%"), Err(Error::Damaged));
}

#[test]
fn the_longest_message_fits_on_the_server() {
    let (mut rudo, mut tino, _) = family();
    // The chat's limit of 2,000 characters, in the longest way to write them.
    let text = "ሀ".repeat(2_000);
    assert!(text.len() <= MAX_TEXT_BYTES);
    assert_eq!(tino.open(&rudo.seal(&text).unwrap()).unwrap().text, text);
    let most = rudo.seal(&"a".repeat(MAX_TEXT_BYTES)).unwrap();
    assert!(most.len() <= 10_000, "{}", most.len());
    let more = rudo.seal(&"a".repeat(MAX_TEXT_BYTES + 1));
    assert_eq!(more, Err(Error::TooLong));
    // Short messages all look alike.
    let (yes, no) = (rudo.seal("yes").unwrap(), rudo.seal("not today").unwrap());
    assert_eq!(yes.len(), no.len());
}

#[test]
fn a_new_device_reads_only_what_comes_after_it() {
    let (mut rudo, mut tino, mut tv) = family();
    let before = tino.seal("before").unwrap();
    let mut tablet = device("tino", "tablet");
    let_in(&mut rudo, &mut tablet, &mut [&mut tino, &mut tv]);
    assert_eq!(tablet.open(&before), Err(Error::CannotOpen));
    // The others still open what was on its way during the change.
    assert_eq!(rudo.open(&before).unwrap().text, "before");
    let after = tino.seal("after").unwrap();
    assert_eq!(tablet.open(&after).unwrap().text, "after");
}

#[test]
fn a_removed_device_reads_nothing_new() {
    let (mut rudo, mut tino, mut tv) = family();
    let change = rudo.remove(&[id("tino", "phone")]).unwrap();
    let applied = tv.apply(&change.commit).unwrap();
    assert_eq!(
        applied,
        Applied {
            by: id("rudo", "phone"),
            added: vec![],
            removed: vec![id("tino", "phone")],
            removed_me: false,
        }
    );
    assert!(tino.apply(&change.commit).unwrap().removed_me);
    rudo.confirm().unwrap();
    let sealed = rudo.seal("surprise party").unwrap();
    assert_eq!(tv.open(&sealed).unwrap().text, "surprise party");
    assert_eq!(tino.open(&sealed), Err(Error::Removed));
    assert_eq!(tino.seal("still here"), Err(Error::Removed));
    let mut tino = restarted(tino);
    assert_eq!(tino.open(&sealed), Err(Error::Removed));
    assert!(!tino.is_in());
    assert_eq!(
        rudo.members().unwrap(),
        [id("rudo", "phone"), id("rudo", "tv")]
    );
}

#[test]
fn a_removed_device_that_ignores_the_change_is_out_all_the_same() {
    let (mut rudo, mut tino, _) = family();
    rudo.remove(&[id("tino", "phone")]).unwrap();
    rudo.confirm().unwrap();
    let sealed = rudo.seal("surprise party").unwrap();
    assert_eq!(tino.open(&sealed), Err(Error::Behind));
}

#[test]
fn several_devices_in_one_change() {
    let mut rudo = device("rudo", "phone");
    rudo.create(FAMILY).unwrap();
    let (mut a, mut b) = (device("tino", "phone"), device("tino", "tv"));
    let packages = [a.key_package().unwrap(), b.key_package().unwrap()];
    let change = rudo.add(&packages).unwrap();
    let applied = rudo.confirm().unwrap();
    assert_eq!(applied.added, [id("tino", "phone"), id("tino", "tv")]);
    let welcome = change.welcome.unwrap();
    a.join(FAMILY, &welcome).unwrap();
    b.join(FAMILY, &welcome).unwrap();
    let sealed = a.seal("hello TV").unwrap();
    assert_eq!(b.open(&sealed).unwrap().text, "hello TV");
    // Both of Tino's devices go at once.
    let change = rudo.remove(&applied.added).unwrap();
    assert!(a.apply(&change.commit).unwrap().removed_me);
    assert!(b.apply(&change.commit).unwrap().removed_me);
}

#[test]
fn of_two_changes_at_once_the_second_is_tried_again() {
    let (mut rudo, mut tino, mut tv) = family();
    let (mut x, mut y) = (device("nyasha", "phone"), device("tino", "tablet"));
    let first = rudo.add(&[x.key_package().unwrap()]).unwrap();
    let package = y.key_package().unwrap();
    let second = tino.add(std::slice::from_ref(&package)).unwrap();
    assert_eq!(first.epoch, second.epoch);
    // Nothing is written or changed while a change waits.
    assert_eq!(tino.seal("wait"), Err(Error::ChangeWaiting));
    assert!(matches!(tino.renew(), Err(Error::ChangeWaiting)));

    // The server takes Rudo's. Tino's gives up its own when it comes by.
    rudo.confirm().unwrap();
    tino.apply(&first.commit).unwrap();
    tv.apply(&first.commit).unwrap();
    x.join(FAMILY, &first.welcome.unwrap()).unwrap();
    assert!(tino.waiting().is_none());
    assert_eq!(tv.apply(&second.commit), Err(Error::Old));

    let again = tino.add(&[package]).unwrap();
    for other in [&mut rudo, &mut tv, &mut x] {
        other.apply(&again.commit).unwrap();
    }
    tino.confirm().unwrap();
    y.join(FAMILY, &again.welcome.unwrap()).unwrap();
    let sealed = y.seal("made it").unwrap();
    for other in [&mut rudo, &mut tino, &mut tv, &mut x] {
        assert_eq!(other.open(&sealed).unwrap().text, "made it");
    }
}

#[test]
fn a_change_whose_answer_got_lost_is_confirmed_after_a_restart() {
    let (mut rudo, mut tino, _) = family();
    let change = rudo.renew().unwrap();
    tino.apply(&change.commit).unwrap();
    // The app closed before the server's answer came.
    let mut rudo = restarted(rudo);
    assert_eq!(rudo.waiting(), Some(&change.commit[..]));
    assert_eq!(rudo.apply(&change.commit).unwrap().by, id("rudo", "phone"));
    let sealed = rudo.seal("back").unwrap();
    assert_eq!(tino.open(&sealed).unwrap().text, "back");
    assert_eq!(rudo.confirm(), Err(Error::NoChange));
}

#[test]
fn a_change_can_be_taken_back() {
    let (mut rudo, mut tino, _) = family();
    rudo.renew().unwrap();
    rudo.discard().unwrap();
    let sealed = rudo.seal("never mind").unwrap();
    assert_eq!(tino.open(&sealed).unwrap().text, "never mind");
}

#[test]
fn a_tv_that_was_off_catches_up_in_order() {
    let (mut rudo, mut tino, tv) = family();
    let mut tv = restarted(tv);
    let one = rudo.seal("one").unwrap();
    let change = tino.renew().unwrap();
    rudo.apply(&change.commit).unwrap();
    tino.confirm().unwrap();
    let two = rudo.seal("two").unwrap();
    assert_eq!(epoch_of(&two), Ok(epoch_of(&one).unwrap() + 1));

    assert_eq!(tv.open(&two), Err(Error::Behind));
    tv.apply(&change.commit).unwrap();
    // The newest first, as the chat loads them.
    assert_eq!(tv.open(&two).unwrap().text, "two");
    assert_eq!(tv.open(&one).unwrap().text, "one");
}

#[test]
fn many_messages_out_of_order_and_across_restarts() {
    let (mut rudo, mut tino, _) = family();
    let mut sealed = Vec::new();
    for n in 0..120 {
        sealed.push(rudo.seal(&n.to_string()).unwrap());
        rudo = restarted(rudo);
    }
    for (n, message) in sealed.iter().enumerate().rev() {
        assert_eq!(tino.open(message).unwrap().text, n.to_string());
        if n % 40 == 0 {
            tino = restarted(tino);
        }
    }
}

#[test]
fn codes_match_on_both_sides_and_only_there() {
    let (rudo, tino, tv) = family();
    assert_eq!(rudo.family_code().unwrap(), tino.family_code().unwrap());
    assert_eq!(rudo.family_code().unwrap(), tv.family_code().unwrap());
    let (one, two) = (device("nyasha", "phone"), device("nyasha", "phone"));
    let (one, two) = (one.key_package().unwrap(), two.key_package().unwrap());
    let code = code_of(&one).unwrap();
    assert_eq!(code.len(), 14);
    assert_eq!(owner_of(&one).unwrap(), id("nyasha", "phone"));
    assert_eq!(owner_of(b"nonsense"), Err(Error::Damaged));
    assert_ne!(code, code_of(&two).unwrap());
    let mut other = device("rudo", "phone");
    other.create(FAMILY).unwrap();
    assert_ne!(other.family_code().unwrap(), rudo.family_code().unwrap());
}

#[test]
fn what_does_not_fit_is_refused() {
    assert_eq!(Device::new("", "x").err(), Some(Error::BadId));
    assert_eq!(Device::new("a/b", "x").err(), Some(Error::BadId));
    let mut stranger = device("nyasha", "phone");
    assert_eq!(stranger.seal("hi"), Err(Error::NotJoined));
    let (mut rudo, _, _) = family();
    let bad = rudo.add(&[b"nonsense".to_vec()]);
    assert_eq!(bad.unwrap_err(), Error::Damaged);
    let gone = rudo.remove(&[id("nobody", "x")]);
    assert_eq!(gone.unwrap_err(), Error::NoSuchDevice);
    let me = rudo.remove(&[id("rudo", "phone")]);
    assert_eq!(me.unwrap_err(), Error::NotAllowed);
    assert_eq!(rudo.create(FAMILY), Err(Error::AlreadyJoined));

    let change = rudo.add(&[stranger.key_package().unwrap()]).unwrap();
    let welcome = change.welcome.unwrap();
    assert_eq!(
        stranger.join("another-family", &welcome),
        Err(Error::WrongFamily)
    );
    // A welcome is for the device it was made for.
    let mut thief = device("nyasha", "phone");
    assert_eq!(thief.join(FAMILY, &welcome), Err(Error::Damaged));
}

#[test]
fn a_damaged_state_is_told_apart_from_a_newer_one() {
    let (rudo, _, _) = family();
    let state = rudo.save().unwrap();
    assert_eq!(Device::load(&[]).err(), Some(Error::Damaged));
    let short = &state[..state.len() / 2];
    assert_eq!(Device::load(short).err(), Some(Error::Damaged));
    let mut newer = state;
    newer[0] = 2;
    assert_eq!(Device::load(&newer).err(), Some(Error::UnknownFormat));
}
