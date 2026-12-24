#!/bin/sh
# Builds the website's copy of the library into lib/family/sealed/wasm.
# Needs wasm-bindgen 0.2.130, the version in Cargo.toml, on the PATH.
set -eu
cd "$(dirname "$0")"
out=../lib/family/sealed/wasm
target=wasm32-unknown-unknown
home="${CARGO_HOME:-$HOME/.cargo}"

# No folder names of whoever builds it, so that every build is the same.
export RUSTFLAGS="--remap-path-prefix=$home=/cargo --remap-path-prefix=$(pwd)=/seal"
cargo build --locked --release --lib --target "$target"
wasm-bindgen --target web --out-dir "$out" \
  "${CARGO_TARGET_DIR:-target}/$target/release/family_seal.wasm"
rm -f "$out/family_seal_bg.wasm.d.ts"
