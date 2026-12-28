---
name: ffivibe
description: Build, extend and benchmark FfiVibe's C, Zig, Rust and Go bindings on VibeLang 0.0.16. Use for VIP-81 signatures, layout parity, capability tests and TypeScript consumers in this repository.
---

# FfiVibe

Work from the package root on Linux x64. See [the binding guide](docs/language.md) for the buffer contracts. Use `npm ci`, `npm run build`, `npm test` and `npm run bench -- --smoke`. The CLI sets the absolute library search path in child processes. For a standalone driver set `VIBE_FFI_LIBRARY_PATH="$PWD/dist"` and run Bun or Node with `--experimental-ffi`.

## Add a kernel

1. Start with a JS reference in `bench/reference.mjs`. Specify units, output capacity, overlapping-view behavior and error semantics.
2. Put the C ABI export in `native/`. Mirror its parameter order in `src/*.vibe`. Each slice expands to a pointer followed by a size_t element count. Use a named source import for extracted scalar signatures like `layout_at`. For explicit slice semantics and optimization flags, add a shared library to `scripts/build.sh`.
3. For a new struct, update the C layout oracle and the inspection loop together. Allocate through the schema. A pointer carries no capacity.
4. Keep grants at the call site. Exercise denial before and after initial load. Test sentinels around subarrays, short buffers, boundary sizes and decoded results in `test/runtime.mjs`. Check both declaration paths with stock TypeScript.
5. Rebuild after native edits. Inspect CI output for both runtimes. Only refresh evidence with a full `npm run bench -- --write` run. Preserve slower rows and update the README alongside the raw data.

## Tested examples

<!-- smithers:examples -->
- Running `ffivibe prompt` prints the agent guide from SKILL.md. [Test](test/docs.test.mjs#L9)
- Passing a read-only buffer to a mutable FFI slice fails with EK8105. [Test](test/docs.test.mjs#L13)
<!-- tests fa9648a2453e69aaa7773bef02f4437816b7c864bafab9db7bcaff16e6d03188 -->
<!-- /smithers:examples -->
