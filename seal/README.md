# family-seal

End-to-end encryption for the family chat: one library for the website, the
phones and the TVs. The website uses it (`lib/family/sealed/`) **only for the
families in `SEALED_CHAT_ORGANIZATION_IDS`, and that is nobody yet.** It is being
tried with a made-up family first. The phone and TV apps don't have it yet.

All cryptography is [OpenMLS](https://github.com/openmls/openmls), an
implementation of Messaging Layer Security (RFC 9420). This crate only decides
how the family uses it, and writes no cryptography of its own.

## What it protects

- The server stores messages it can't read.
- A removed device reads nothing written after it was removed.
- A new device reads nothing written before it was let in.
- Post quantum: the cipher suite is `MLS_128_MLKEM768X25519_AES128GCM_SHA256_Ed25519`
  (0x0010), which combines X25519 with ML-KEM-768. Messages someone records
  today stay closed as long as either of the two holds.

## What it does not protect

- Signatures are Ed25519, which is not post quantum. A future quantum computer
  could pretend to be a device from then on, but could not open old messages.
  The way forward is a suite with ML-DSA, once it is published and implemented.
- The cipher suite is an IETF draft (`draft-ietf-mls-pq-ciphersuites`). Its
  number or details can still change, so sealed messages and saved states name
  their suite, and another one is refused rather than misread.
- The server still sees who writes, when, and roughly how much.
- Any device in the group can make a change that every other device accepts.
  Who may let people in is up to the server, which refuses changes from anyone
  but a parent.
- The website's own code comes from the server at every visit, so someone who
  could change the site could also read what is on the screen. An installed app
  doesn't have this weakness.
- The website locks the chat only, not the board or the family's names.
- Someone holding an unlocked device reads what that device reads.

## Rules for the app

1. Save the device after `seal`, `add`, `remove` and `renew`, and only then
   send the result. Starting again from an older state uses a key twice.
2. Only one copy of a device runs at a time. Two tabs are two copies, so the
   website needs a lock.
3. The server takes one change per epoch. `confirm` when it was yours; `apply`
   the other one when it wasn't, and try again.
4. A message opens once, and a device can't open its own messages. Keep the
   text on the device, and write it in the same step as the state.
5. Before a parent lets a device in, they compare `code_of` its key package
   with the code that device shows.

## Check it

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo clippy --target wasm32-unknown-unknown -- -D warnings
cargo test
```

After a change, build the website's copy again with `./build-web.sh` and commit
it. CI builds it too, and fails when the two differ.
