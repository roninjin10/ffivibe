# Verification record

FfiVibe was built in a Cloudflare `node26` sandbox with four vCPUs on Linux x64. The full run used Node 26.5.0 with `--experimental-ffi`, Bun 1.4.4, VibeLang and vibelang-runtime 0.0.16, Effect 4.2.0, GCC 12.2.0, Zig 0.13.0, rustc 1.63.0 and Go 1.26.10. The [first CI run](https://github.com/roninjin10/ffivibe/actions/runs/47628527051) independently exercised the build, layout checks, both runtime suites and a benchmark smoke test.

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
- [Diagnostic fixtures](../../test/negative) are compiled individually because early declaration errors suppressed later call checks in a combined invocation. The CLI requires a failing exit and the expected EK code at the fixture's own location. Seven checks cover EK8101 through EK8105.
- The C layout oracle reports 12/4 and offsets 0,4,8,9 for ImageHeader, then 16/8 and offsets 0,8,9 for ImageStats. The [runtime suite](../../test/runtime.mjs) compares all eleven values, reads and writes schema buffers and checks a pixel count above JS's safe integer range.
- Both engines passed typed QOI failures, exact-path grants, denied pure and effect calls before and after library loading, and width, length and alignment guards. JS already forbids misaligned Float64Array construction. To reach the independent offset check the test supplies a DataView with a deliberately overridden element width.
- Stock TypeScript 5.9.3 resolves both declaration families. Inferred exports containing the runtime's internal StructRecord originally failed emit with TS2883. An explicit ImageHeader annotation on the decoded fields gives consumers a public type. Both engines execute the .ts consumer against emitted JS.
- [Benchmarks](benchmarks.md) include the [raw samples](benchmarks.json). The smoke mode uses smaller inputs and leaves both files unchanged.

## Source extraction

The production C source import binds the layout oracle. The release kernels use foreign declarations for implicit element counts, typed mutable outputs and the C error record.
