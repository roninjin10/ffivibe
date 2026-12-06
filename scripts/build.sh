#!/usr/bin/env bash
set -euo pipefail
mkdir -p dist
cc -Wall -Wextra -Werror -std=c11 -fPIC -shared -O3 native/c/imgcodec.c -o dist/libimgcodec.so
zig build-lib native/zig/fastscan.zig -dynamic -O ReleaseFast -femit-bin=dist/libfastscan.so
rustc --edition 2021 --crate-type cdylib -C opt-level=3 native/rust/crypto.rs -o dist/libcrypto_rle.so
CGO_ENABLED=1 go build -buildmode=c-shared -o dist/libcompute.so native/go/compute.go
node_modules/.bin/vibe
