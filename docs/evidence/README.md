# Verification record

FfiVibe was built in a Cloudflare sandbox with four vCPUs on Linux x64. The full run used Node 26.15.1 with `--experimental-ffi`, Bun 1.4.5, VibeLang and vibelang-runtime 0.0.16, Effect 4.2.1, GCC 12.2.0, Zig 0.17.1, rustc 1.63.0 and Go 1.27.5. The [first CI run](https://github.com/roninjin10/ffivibe/actions/runs/47628527051) independently exercised the build, layout checks, both runtime suites and a benchmark smoke test.

## Reproduce

```sh
bash test/probe.sh
npm ci
npm run build
npm run inspect
npm test
npm run bench -- --write
```

- [Initial probe](../../test/probe.sh) at befe680 returned `[42, 42, 8]` on both engines. The three values are a named C import, a separately linked struct call and the schema size. In the sandbox, a login shell reset PATH to Node 24.22.2. Use a non-login shell and verify `node -v`.
- [Diagnostic fixtures](../../test/negative) are compiled individually because early declaration errors suppressed later call checks in a combined invocation. The CLI requires a failing exit and the expected EK code at the fixture's own location. Nine checks cover EK8101 through EK8105.
- The C layout oracle reports 12/4 and offsets 0,4,8,9 for ImageHeader, then 16/8 and offsets 0,8,9 for ImageStats. The [runtime suite](../../test/runtime.mjs) compares all eleven values, reads and writes schema buffers and checks a pixel count above JS's safe integer range.
- Both engines passed typed QOI failures, exact-path grants, denied pure and effect calls before and after library loading, and width, length and alignment guards. JS already forbids misaligned Float64Array construction. To reach the independent offset check the test supplies a DataView with a deliberately overridden element width.
- Stock TypeScript 7.1.2 resolves both declaration families. Inferred exports containing the runtime's internal StructRecord originally failed emit with TS2883. An explicit ImageHeader annotation on the decoded fields gives consumers a public type. Both engines execute the .ts consumer against emitted JS.
- The Go kernel and JS reference both use block sums. Tests compare them with literal expectations for mixed magnitudes and direct sums over small windows. They also verify recovery after an earlier window overflowed.
- [Benchmarks](benchmarks.md) include the [raw samples](benchmarks.json). The smoke mode uses smaller inputs and leaves both files unchanged. `--write` requires both runtimes.

## Source extraction

The production C source import binds the layout oracle. The release kernels use foreign declarations for implicit element counts, typed mutable outputs and the C error record.

| Source import | Observed on 0.0.16 |
|---|---|
| C | Named layout_at builds with cc and agrees with the Vibe schemas. |
| Zig | [scanSource](../../src/fastscan.vibe) passes the input pointer and an explicit bigint length. BigInt(input.length) in a plain function produced EK0401 for a potentially throwing conversion. Effect.try handles the conversion. Both runtimes check the direct import against a JS count on a nonzero-offset view. |
| Rust | [The direct import](../../test/negative/rust.vibe) of rle_encode produced EK8103, “symbol is not exported by native source” for this pub unsafe extern "C" fn. The rustc cdylib exports the symbol and passes round trips. |
| Go | [The direct import](../../test/negative/go.vibe) of moving_mean produced EK8103 because Float64Array does not match the extracted mut ptr<f64>. The foreign block passes doubles as slices with element counts. |

These observations apply to the exact signatures tested here. Source extraction can behave differently for simpler scalar exports.
