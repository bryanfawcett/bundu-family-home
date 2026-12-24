#!/bin/sh
# Builds the apps' copy of the library into tv/modules/family-seal, where
# neither git nor the website has any use for it.
#   sh build-app.sh android         needs the Android NDK (ANDROID_NDK_HOME)
#   sh build-app.sh ios | tvos      needs a Mac with Xcode
set -eu
cd "$(dirname "$0")"
module="$(cd ../tv/modules/family-seal && pwd)"
built="${CARGO_TARGET_DIR:-$(pwd)/target}"

# This toolchain is in rust-toolchain.toml, and comes with the first use.
export RUSTUP_AUTO_INSTALL=1
rustc --version

build() { # Rust target
  rustup target add "$1"
  cargo build --locked --release --lib --target "$1"
}

case "${1:-}" in
android)
  tools="$(echo "${ANDROID_NDK_HOME:?}"/toolchains/llvm/prebuilt/*/bin)"
  while read -r abi target clang; do
    name="$(echo "$target" | tr '[:lower:]-' '[:upper:]_')"
    lower="$(echo "$target" | tr - _)"
    export "CARGO_TARGET_${name}_LINKER=$tools/${clang}24-clang"
    export "CC_$lower=$tools/${clang}24-clang" "AR_$lower=$tools/llvm-ar"
    # Google Play asks for 16 KB pages. Older NDKs still make 4 KB ones.
    export "CARGO_TARGET_${name}_RUSTFLAGS=-Clink-arg=-Wl,-z,max-page-size=16384"
    build "$target" </dev/null
    mkdir -p "$module/android/src/main/jniLibs/$abi"
    cp "$built/$target/release/libfamily_seal.so" \
      "$module/android/src/main/jniLibs/$abi/"
  done <<ABIS
arm64-v8a aarch64-linux-android aarch64-linux-android
armeabi-v7a armv7-linux-androideabi armv7a-linux-androideabi
x86 i686-linux-android i686-linux-android
x86_64 x86_64-linux-android x86_64-linux-android
ABIS
  ;;
ios | tvos)
  # The lowest version the apps support, as in the module's podspec.
  export IPHONEOS_DEPLOYMENT_TARGET=16.4 TVOS_DEPLOYMENT_TARGET=16.4
  build "aarch64-apple-$1"
  build "aarch64-apple-$1-sim"
  rm -rf "$module/ios/FamilySealCore.xcframework"
  xcodebuild -create-xcframework \
    -library "$built/aarch64-apple-$1/release/libfamily_seal.a" \
    -library "$built/aarch64-apple-$1-sim/release/libfamily_seal.a" \
    -output "$module/ios/FamilySealCore.xcframework"
  ;;
*)
  echo "Say what to build for: android, ios or tvos" >&2
  exit 1
  ;;
esac
