// Deterministic Bun smoke run. Median native, JS and tiny times are 4, 8 and 2 ns.
const unit = 4096
export const smokeResult = {
  runtime: "Bun stub",
  platform: "linux",
  arch: "x64",
  cpu: "stub",
  smoke: true,
  repeats: 3,
  rows: [
    ["C grayscale", 4 * unit],
    ["Zig LF scan", 16 * unit],
    ["Rust RLE", 10 * unit],
    ["Go mean 64", 8 * unit],
  ].map(([kernel, bytes]) => ({
    kernel,
    bytes,
    ffiNs: [8, 4, 2],
    jsNs: [2, 8, 16],
    smallNs: [3, 1, 2],
    nativeMBps: bytes * 250,
    jsMBps: bytes * 125,
    speedup: 2,
    tinyNs: 2,
  })),
}
