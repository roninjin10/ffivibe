import { strict as assert } from "node:assert"
import { cpus } from "node:os"
import * as E from "effect/Effect"
import { Capability } from "vibelang-runtime/ffi"
import { ImageStats, grayscale } from "../dist/imgcodec.js"
import { count_lf } from "../dist/fastscan.js"
import { rle_encode, rle_decode } from "../dist/crypto.js"
import { moving_mean } from "../dist/compute.js"
import * as js from "./reference.mjs"

const smoke = process.argv.includes("--smoke")
const unit = smoke ? 4096 : 2 ** 20
const repeats = smoke ? 3 : 11
const median = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const rows = []
let sink
function elapsed(fn, loops) {
  const start = performance.now()
  for (let i = 0; i < loops; i++) sink = fn()
  return ((performance.now() - start) * 1e6) / loops
}

function measure(kernel, input, native, baseline, verify, tiny) {
  verify(native(), baseline())
  for (let i = 0; i < (smoke ? 2 : 8); i++) {
    baseline()
    native()
  }
  const ffiNs = [],
    jsNs = [],
    smallNs = []
  for (let i = 0; i < repeats; i++) {
    if (i % 2) jsNs.push(elapsed(baseline, 1))
    ffiNs.push(elapsed(native, 1))
    if (!(i % 2)) jsNs.push(elapsed(baseline, 1))
    smallNs.push(elapsed(tiny, smoke ? 100 : 10000))
  }
  verify(native(), baseline())
  const bytes = input.byteLength
  rows.push({
    kernel,
    bytes,
    nativeMBps: (bytes * 1000) / median(ffiNs),
    jsMBps: (bytes * 1000) / median(jsNs),
    speedup: median(jsNs) / median(ffiNs),
    tinyNs: median(smallNs),
    ffiNs,
    jsNs,
    smallNs,
  })
}

function bench() {
  let seed = 12345
  const bytes = (n) => {
    const a = new Uint8Array(n)
    for (let i = 0; i < n; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      a[i] = seed >>> 24
    }
    return a
  }
  const rgba = bytes(4 * unit),
    gray = new Uint8Array(unit),
    ref = new Uint8Array(unit)
  const stats = ImageStats.alloc(),
    pixel = rgba.subarray(0, 4)
  measure(
    "C grayscale",
    rgba,
    () => grayscale(rgba, gray, stats),
    () => js.gray(rgba, ref),
    (ok, expected) => {
      assert.equal(ok, 1)
      assert.deepEqual(ImageStats.read(stats), expected)
      assert.deepEqual(gray, ref)
    },
    () => grayscale(pixel, gray, stats),
  )
  const text = bytes(16 * unit),
    one = text.subarray(0, 1)
  measure(
    "Zig LF scan",
    text,
    () => count_lf(text),
    () => js.lines(text),
    (a, b) => assert.equal(a, BigInt(b)),
    () => count_lf(one),
  )
  const raw = bytes(10 * unit)
  for (let i = 1; i < raw.length; i++) if (i % 8) raw[i] = raw[i - 1]
  const compressed = new Uint8Array(raw.length * 2),
    expected = new Uint8Array(compressed.length)
  const decoded = new Uint8Array(raw.length)
  measure(
    "Rust RLE",
    raw,
    () => rle_encode(raw, compressed),
    () => js.encode(raw, expected),
    (a, b) => {
      assert.equal(a, BigInt(b))
      assert.deepEqual(compressed.subarray(0, b), expected.subarray(0, b))
      assert.equal(rle_decode(compressed.subarray(0, b), decoded), BigInt(raw.length))
      assert.deepEqual(decoded, raw)
    },
    () => rle_encode(one, compressed),
  )
  const series = Float64Array.from(text.subarray(0, unit)),
    item = series.subarray(0, 1)
  const means = new Float64Array(unit),
    reference = new Float64Array(unit)
  measure(
    "Go mean 64",
    series,
    () => moving_mean(series, means, 64),
    () => js.moving(series, reference, 64),
    (a, b) => {
      assert.equal(a, BigInt(b))
      assert.deepEqual(means, reference)
    },
    () => moving_mean(item, means, 64),
  )
}
await E.runPromise(E.provide(E.sync(bench), Capability.allowAll))
console.log(
  JSON.stringify({
    runtime: process.versions.bun ? "Bun " + process.versions.bun : "Node " + process.versions.node,
    cpu: cpus()[0]?.model,
    arch: process.arch,
    platform: process.platform,
    smoke,
    repeats,
    rows,
    sink: String(sink),
  }),
)
