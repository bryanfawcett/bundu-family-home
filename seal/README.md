# family-seal

End-to-end encryption for the family chat: one library for the website, the
phones and Apple TV. Google TV shows the website. It is used **only for the
families in `SEALED_CHAT_ORGANIZATION_IDS`, and that is nobody yet**, while it is
tried with a made-up family.

- The website: `lib/family/sealed/`, with this library as WebAssembly.
- The phone, tablet and Apple TV apps: `tv/src/seal/` and `tv/modules/family-seal`.
  Everything above the library is the website's own code. **Apps for the stores are
  built without the library for now**, so a locked chat can't be opened in them. The
  answers to the stores about encryption have to change first: see `tv/README.md`.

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
   website needs a lock. A backup is a copy too, so the apps keep the state in a
   folder that backups leave out.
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

`src/native.rs` is how the apps reach it: one function, JSON in and out, so the
Swift and Kotlin hold no logic. `build-app.sh` builds it for them. To let an app
and a browser talk to each other in the website's tests, as CI does:

```sh
cargo build --example ask
cd .. && SEAL_APP=$PWD/seal/target/debug/examples/ask pnpm exec jest sealed-chat
```
