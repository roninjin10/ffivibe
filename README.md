# FfiVibe

[![CI](https://github.com/roninjin10/ffivibe/actions/workflows/ci.yml/badge.svg)](https://github.com/roninjin10/ffivibe/actions/workflows/ci.yml)

**Four native languages, one typed VibeLang 0.0.16 boundary.** Parse a QOI header in C, count line feeds in Zig, compress bytes in Rust and compute rolling means in Go. Run the same emitted ES modules under Bun 1.4.5 and Node 26.15.1 with `--experimental-ffi`.

The FFI layer adds zero native binding dependencies. VibeLang and Effect provide the language runtime. Each kernel uses its language's toolchain and a C ABI. There is no N-API addon, node-gyp, cmake-js or napi-rs in the build.

[Binding guide](docs/language.md) · [Agent skill](SKILL.md) · [Verification](docs/evidence/README.md) · [Raw timing samples](docs/evidence/benchmarks.json)

## Run it

Use Linux x64 with Node 26.15.1, Bun 1.4.5, a C11 compiler, Zig 0.17.1, rustc and Go 1.27.5 with cgo. The [CI workflow](.github/workflows/ci.yml) shows installation on Ubuntu. From the checkout run

```sh
npm ci
npm run check           # positive modules and nine intentional failures
npm run build           # .so libraries, JS, .d.ts and .d.vibe.ts
npm run inspect         # compare both schemas with compiled C
npm test                # diagnostics, stock tsc and both runtime suites
npm run bench           # use -- --smoke for a shorter correctness run
npm run prompt          # print SKILL.md
```

To refresh both sets of measurements, run `npm run bench -- --write` with Bun and a Node binary that supports `node:ffi`. A local smoke run can use Bun alone if Node lacks the FFI flag or module. CI requires both runtimes, even in smoke mode. Smoke runs check three sample pairs for each of the four kernels and leave the saved measurements untouched.

The CLI also accepts `node bin/ffivibe.mjs help`. For a standalone TypeScript example after building, run

```sh
export VIBE_FFI_LIBRARY_PATH="$PWD/dist"
bun test/consumer.ts
node --experimental-ffi test/consumer.ts
```

## One call from each language

These are the actual VibeLang bindings, abbreviated to the public operations. Each slice becomes a borrowed pointer and element count. The [TypeScript consumer](test/consumer.ts) runs all four in one Effect.

```vibe
// C · the compiler builds the layout oracle from source
import { layout_at } from "../native/c/layout.c" with { type: "ffi" }

@repr("C")
export schema ImageHeader {
  readonly width: u32
  readonly height: u32
  readonly channels: u8
  readonly flags: u8
}

export error ImageDecodeError { code: number }
export foreign "c" from "libimgcodec" {
  effect fn parse_qoi(input: slice<u8>, out: mut ptr<ImageHeader>): void ! ImageDecodeError
  pure fn pixel_count(header: ptr<ImageHeader>): u64
}

// Zig · count LF bytes with 32 lanes and a scalar tail
export foreign "c" from "libfastscan" {
  pure fn count_lf(input: slice<u8>): usize
}

// Rust · encode runs into count/value pairs
export foreign "c" from "libcrypto_rle" {
  pure fn rle_encode(input: slice<u8>, out: mut slice<u8>): usize
  pure fn rle_decode(input: slice<u8>, out: mut slice<u8>): usize
}

// Go · write a trailing average for each sample
export foreign "c" from "libcompute" {
  pure fn moving_mean(input: slice<f64>, out: mut slice<f64>, width: u32): usize
}
```

The [C module](src/imgcodec.vibe) also transforms decoded RGBA pixels into grayscale and reports luminance statistics. Header parsing and pixel processing are independent. The parser handles the QOI header only.

| Schema | Size | Alignment | Byte offsets verified against C |
|---|---:|---:|---|
| ImageHeader | 12 | 4 | width 0, height 4, channels 8, flags 9 |
| ImageStats | 16 | 8 | sum 0, min 8, max 9 |

## Give the caller authority

```ts
import * as E from "effect/Effect"
import { Capability } from "vibelang-runtime/ffi"
import { inspectHeader } from "./dist/imgcodec.js"

const path = process.cwd() + "/dist/libimgcodec.so"
const input = Uint8Array.of(113, 111, 105, 102)
const result = await E.runPromise(E.provide(inspectHeader(input), Capability.allowPaths([path])))
// ImageDecodeError with code 1 and message "truncated QOI header"
```

Set the library search path as above. Grant only trusted files. The capability checks access to native functions. Once called, native code has the process's privileges and can block or crash it.

| Boundary | Checked result |
|---|---|
| Map parameter, recursive field | EK8101, EK8102 |
| Unknown symbol, namespace or wrong argument | EK8103 |
| Pure error channel, readonly output | EK8104, EK8105 |
| denyAll or excluded library, before and after loading | FfiCallError 5801 for effects, EK5801 for pure calls |
| Exact image path | C decode succeeds, Zig and the layout library stay denied |
| Wrong width, partial element or unaligned view | Runtime TypeError before dispatch |
| Short header, bad magic or invalid fields | Typed ImageDecodeError codes 1, 2 and 3 |

## Throughput in a four-vCPU Cloudflare sandbox

Native and JS columns are decimal MB/s. Ratios compare median JS time with median native time on identical inputs. The final column includes the wrapper and one minimal unit of native work.

Runtime | Kernel | Input bytes | Native MB/s | JS MB/s | JS time / native time | Tiny call ns
---|---|---:|---:|---:|---:|---:
Bun 1.4.5 | C grayscale | 4194304 | 2379.7 | 2188.9 | 1.09× | 249.4
Bun 1.4.5 | Zig LF scan | 16777216 | 56804.5 | 2146.4 | 26.46× | 197.4
Bun 1.4.5 | Rust RLE | 10485760 | 1447.1 | 1423.6 | 1.02× | 240.1
Bun 1.4.5 | Go mean 64 | 8388608 | 3706.9 | 3218.3 | 1.15× | 562.3
Node 26.15.1 | C grayscale | 4194304 | 2308.6 | 1231.4 | 1.87× | 1140.0
Node 26.15.1 | Zig LF scan | 16777216 | 37318.3 | 1194.8 | 31.23× | 439.9
Node 26.15.1 | Rust RLE | 10485760 | 1495.8 | 991.3 | 1.51× | 998.1
Node 26.15.1 | Go mean 64 | 8388608 | 3571.9 | 970.4 | 3.68× | 1287.1

The Zig scan of 16 MiB byte arrays showed the largest speedup on both runtimes. Across 1,048,576 samples, the Go moving mean ran 1.15× as fast as its JS baseline on Bun and 3.68× as fast on Node. The Go call crosses cgo, which matters for short arrays. Use the [method and samples](docs/evidence/benchmarks.md) to compare on your machine.

## Tested examples

<!-- smithers:examples -->
- Running `ffivibe prompt` prints the agent guide from SKILL.md. [Test](test/docs.test.mjs#L9)
- Passing a read-only buffer to a mutable FFI slice fails with EK8105. [Test](test/docs.test.mjs#L13)
<!-- tests fa9648a2453e69aaa7773bef02f4437816b7c864bafab9db7bcaff16e6d03188 -->
<!-- /smithers:examples -->

[Refresh these examples](https://github.com/smithersai/action/blob/40d0826e9f0fab38e189aa64ab8fa6a25af23303/docs/README.md) after changing the tests.
