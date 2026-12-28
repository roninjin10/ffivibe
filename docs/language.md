# Binding a native kernel

FfiVibe targets the shipped [VIP-81 implementation](https://github.com/smithersai/vibelang/blob/vibe/docs/user/src/vibelang-features/native-ffi.md) on 64-bit Linux. The [proposal](https://github.com/smithersai/vibelang/blob/vibe/docs/design/vips/0081-native-ffi.md) also describes future features. In 0.0.16 both call modes occupy the calling thread. Move a long-running workload to a worker yourself if the event loop has a latency budget.

## Choose the boundary

```vibe
import { layout_at } from "../native/c/layout.c" with { type: "ffi" }

export function layoutAt(index: number): number {
  return layout_at(index)
}
```

Named imports let the compiler read native parameter types. Give the result an explicit type. Checking reads source text. Emit invokes the toolchain and writes a content-addressed library under `.vibe/ffi-cache`. Preserve its location relative to the generated JS. The source import in [imgcodec](../src/imgcodec.vibe) checks layouts independently of the image library.

```vibe
export foreign "c" from "libcompute" {
  pure fn moving_mean(input: slice<f64>, out: mut slice<f64>, width: u32): usize
}
```

A foreign block lets the author specify slices, mutability, error channels and the shared library name. We use this form for all four large kernels to keep release flags explicit and bind pairs as slices. Verify the spelling and argument order against native code yourself. The compiler cannot check a declaration against a binary. On Linux the runtime appends `.so` and searches `VIBE_FFI_LIBRARY_PATH`. Set it before the first call. Cached symbols still check the current fiber's grant.

## Memory contracts

- A `slice<u8>` takes a Uint8Array. A `slice<f64>` takes a Float64Array and passes the number of doubles. `usize` and `u64` results are bigint. Supply distinct live input and output arrays. Keep them stable for each synchronous call. Never retain pointers. Use nonempty views for portable behavior.
- Only use schema-allocated buffers for struct pointers. The runtime checks slice widths, complete element counts and alignment. Raw pointers have no length check. Matching widths alone cannot prove the correct numeric interpretation or mutability in JS.
- [C](../native/c/imgcodec.c) parses the first 14 bytes of a QOI file, including big-endian dimensions. It validates the header only. Header flags hold the colorspace byte. Grayscale separately accepts decoded RGBA, ignores alpha, and writes one rounded luma byte per pixel plus sum, min and max. Supply a multiple of four input bytes. Status 1 means success and 0 rejects bad lengths.
- [Zig](../native/zig/fastscan.zig) counts LF bytes in 32-byte groups with a scalar tail. A final unterminated line adds nothing.
- [Rust](../native/rust/crypto.rs) uses byte pairs of run length and value. Allocate twice the input size for worst-case encoding. Decode into a known bounded size. Zero denotes empty input or failure, including overlapping buffers, short output or malformed pairs. Discard partial output on failure. RLE provides compression only.
- [Go](../native/go/compute.go) takes finite doubles and a positive u32 window. Output needs one double per sample. Startup prefixes divide by their current size. Later windows add a suffix of the previous block to a prefix of the current one, so samples outside the window do not affect the result. Returns the number written, or zero on bad capacity or window. Ordinary rounding applies within each window. If a window's sum overflows, its output can be non-finite, but later windows recover.

## Handle errors and grants

```vibe
export effect function inspectHeader(input: Uint8Array) {
  return decode(input) catch { when ImageDecodeError(let e): e }
}
```

The effect declaration adds a trailing pointer to a zeroed 24-byte error record. On this ABI the i32 code starts at 0, a UTF-8 pointer at 8 and the size_t length at 16. C uses static strings so the runtime can copy bytes after return. A nonzero code constructs ImageDecodeError with a message. The catch arm handles only that tag. A capability failure continues through the Effect error channel.

Grant an exact trusted absolute path with `Capability.allowPaths([path])` around the calling Effect. A pure call outside a fiber is denied. The layer controls dispatch and loading. It cannot contain arbitrary native instructions, protect against a replaced library file, or constrain build scripts. Compile and load trusted code only.

## TypeScript

Build first. [The consumer](../test/consumer.ts) imports emitted ESM with ordinary .d.ts declarations. [The sidecar check](../test/sidecar.ts) imports .vibe paths with allowArbitraryExtensions and rootDirs. Run `npm test` to exercise both resolution modes. The sidecar file is for type checking only. Use the compiled JS specifier at runtime.

## Tested examples

<!-- smithers:examples -->
- Running `ffivibe prompt` prints the agent guide from SKILL.md. [Test](../test/docs.test.mjs#L9)
- Passing a read-only buffer to a mutable FFI slice fails with EK8105. [Test](../test/docs.test.mjs#L13)
<!-- tests fa9648a2453e69aaa7773bef02f4437816b7c864bafab9db7bcaff16e6d03188 -->
<!-- /smithers:examples -->
