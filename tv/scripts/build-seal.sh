#!/bin/sh
# Expo runs this first on its build machine. A profile with SEAL_IN_APP=1 in
# eas.json gets the encryption library (../seal), and any other build goes
# without it: until the family's locked chat is switched on, the store apps
# carry no encryption of their own, as the stores have been told.
set -eu
cd "$(dirname "$0")/.."

if [ "${SEAL_IN_APP:-}" != 1 ]; then
  # Never on someone's own computer.
  if [ "${EAS_BUILD:-}" = true ]; then rm -rf modules/family-seal; fi
  exit 0
fi

if ! command -v rustup >/dev/null; then
  curl --proto '=https' --tlsv1.2 -fsS https://sh.rustup.rs |
    sh -s -- -y --profile minimal --default-toolchain none
  PATH="${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"
fi

case "${EAS_BUILD_PLATFORM:?}" in
android)
  if [ -z "${ANDROID_NDK_HOME:-}" ]; then
    ANDROID_NDK_HOME="$(ls -d "${ANDROID_HOME:-$ANDROID_SDK_ROOT}"/ndk/* | sort -V | tail -1)"
    export ANDROID_NDK_HOME
  fi
  sh ../seal/build-app.sh android
  ;;
ios)
  if [ "${MOBILE_APP:-}" = 1 ]; then
    sh ../seal/build-app.sh ios
  else
    sh ../seal/build-app.sh tvos
  fi
  ;;
esac
