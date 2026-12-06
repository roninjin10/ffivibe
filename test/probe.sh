#!/bin/bash
set -euo pipefail
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
cd "$dir"
node -v; bun -v; node --experimental-ffi -e 'console.log(Object.keys(require("node:ffi")))' || :
for t in cc zig rustc go; do which $t || :; done
echo '{"name":"probe","type":"module"}' > package.json
npm install --no-audit --no-fund vibelang@0.0.16 vibelang-runtime@0.0.16 effect@4.2.0
command -v cc || (apt-get update -qq && apt-get install -y gcc libc6-dev >/dev/null)
mkdir src
echo '{"compilerOptions":{"target":"ES2022","module":"NodeNext","strict":true,"rootDir":"src","outDir":"dist","noEmitOnError":true,"rewriteRelativeImportExtensions":true,"skipLibCheck":true,"types":[],"allowArbitraryExtensions":true,"declaration":true},"include":["src"],"vibe":{"sidecarDir":".vibe/declarations"}}' > tsconfig.json
echo '#include <stdint.h>
uint32_t twice(uint32_t x) { return x*2; }
uint32_t area(const uint32_t *h) { return h[0]*h[1]; }' > src/probe.c
cc -shared -fPIC src/probe.c -o libprobe.so
cat > src/main.vibe <<'EOF'
import { twice } from "./probe.c" with { type: "ffi" }
import { Capability } from "vibelang-runtime/ffi"
@repr("C")
export schema Header { readonly width: u32; readonly height: u32 }
export foreign "c" from "libprobe" {
  pure fn area(h: ptr<Header>): u32
}
export effect function main() {
  provide Capability.allowAll {
    const n: number = twice(21)
    return [n, area(Header.alloc({width: 6, height: 7})), Header.size]
  }
}
EOF
node_modules/.bin/vibe
ls dist; cat dist/main.*
echo 'import {main} from "./dist/main.js"; import {runPromise} from "effect/Effect"; const a=await runPromise(main()); console.log(a); if (String(a)!=="42,42,8") throw Error("ABI")' > drive.mjs
export VIBE_FFI_LIBRARY_PATH="$PWD"
bun drive.mjs
node --experimental-ffi drive.mjs
