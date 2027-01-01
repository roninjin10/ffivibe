import assert from "node:assert/strict"
import * as E from "effect/Effect"
import { Capability } from "vibelang-runtime/ffi"
import {
  ImageHeader,
  ImageStats,
  ImageDecodeError,
  decode,
  inspectHeader,
  grayscale,
  pixel_count,
  layoutAt,
} from "../dist/imgcodec.js"
import { moving_mean } from "../dist/compute.js"
import { count_lf, scanSource } from "../dist/fastscan.js"
import { rle_encode, rle_decode } from "../dist/crypto.js"
import { inspect } from "./layout.mjs"
import { checkRle } from "./rle.mjs"
import * as js from "../bench/reference.mjs"

const run = (program, layer = Capability.allowAll) => E.runPromise(E.provide(program, layer))
const qoi = Uint8Array.of(113, 111, 105, 102, 0, 0, 2, 128, 0, 0, 1, 224, 4, 1)
const imageOnly = Capability.allowPaths([process.env.VIBE_FFI_LIBRARY_PATH + "/libimgcodec.so"])
const denied = (e) => e.code === "EK5801" && e.reason === "capability-denied"
async function denial() {
  for (const policy of [Capability.denyAll, Capability.allowPaths(["*/libcompute.so"])]) {
    const error = await run(E.flip(inspectHeader(qoi)), policy)
    assert.equal(error._tag, "FfiCallError")
    assert.equal(error.code, 5801)
    await run(
      E.sync(() => assert.throws(() => pixel_count(ImageHeader.alloc()), denied)),
      policy,
    )
  }
  await run(
    E.sync(() => {
      assert.throws(() => count_lf(qoi), denied)
      assert.throws(() => layoutAt(0), denied)
    }),
    imageOnly,
  )
  assert.throws(() => layoutAt(0), denied)
}
await denial()
const parsed = await run(decode(qoi), imageOnly)
assert.deepEqual(parsed.header, { width: 640, height: 480, channels: 4, flags: 1 })
assert.equal(parsed.pixels, 307200n)
for (const [input, code, message] of [
  [qoi.subarray(0, 13), 1, "truncated QOI header"],
  [new Uint8Array(14), 2, "invalid QOI magic"],
  [qoi.with(12, 1), 3, "invalid QOI fields"],
]) {
  const result = await run(inspectHeader(input))
  assert.ok(result instanceof ImageDecodeError)
  assert.deepEqual([result._tag, result.code, result.message], ["ImageDecodeError", code, message])
}
console.log("QOI, typed catch and path grant passed")

await run(
  E.sync(() => {
    inspect()
    const inspectOffsets = (offsets) =>
      inspect({ size: ImageHeader.size, align: ImageHeader.align, offsets })
    assert.throws(
      () => inspectOffsets({ height: 0, width: 4, channels: 8, flags: 9 }),
      /ImageHeader: field offsets must be strictly increasing/,
    )
    assert.throws(() => inspectOffsets({ ...ImageHeader.offsets, extra: 10 }), /ImageHeader: fields/)
    assert.throws(() => inspectOffsets({ width: 0, height: 4, channels: 8 }), /ImageHeader: fields/)
    const h = ImageHeader.alloc()
    ImageHeader.write(h, { width: 0xffffffff, height: 0xffffffff, channels: 4, flags: 0 })
    assert.equal(pixel_count(h), 0xffffffffn ** 2n)
    const stats = ImageStats.alloc()
    const rgba = Uint8Array.of(255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 0)
    const out = new Uint8Array(5).fill(9)
    assert.equal(grayscale(rgba, out.subarray(1, 4), stats), 1)
    assert.deepEqual([...out], [9, 77, 149, 29, 9])
    assert.deepEqual(ImageStats.read(stats), { sum: 255n, min: 29, max: 149 })
    assert.equal(grayscale(rgba, out.subarray(0, 2), stats), 0)
    assert.equal(grayscale(rgba.subarray(1), out, stats), 0)
    const doubles = new Float64Array(4)
    assert.throws(() => moving_mean(new Uint8Array(8), doubles, 1), /8 bytes wide/)
    assert.throws(() => moving_mean(doubles, new Float32Array(4), 1), /8 bytes wide/)
    // Real Float64Array constructors reject unaligned views. Spoof the width on
    // a DataView to reach the bridge's independent offset and length guards.
    const view = (offset, n) =>
      Object.assign(new DataView(new ArrayBuffer(24), offset, n), { BYTES_PER_ELEMENT: 8 })
    assert.throws(() => moving_mean(view(1, 8), doubles, 1), /not aligned/)
    assert.throws(() => moving_mean(view(0, 7), doubles, 1), /not a whole number/)
    const means = new Float64Array(doubles.length)
    assert.equal(moving_mean(doubles, means, 0), 0n)
    assert.equal(moving_mean(doubles, means.subarray(1), 2), 0n)
    assert.equal(moving_mean(doubles, doubles, 0), 0n)
    assert.equal(moving_mean(doubles, doubles.subarray(1), 2), 0n)
    assert.equal(rle_decode(Uint8Array.of(0, 1), qoi), 0n)
    assert.equal(rle_decode(Uint8Array.of(1), qoi), 0n)
    assert.equal(rle_decode(Uint8Array.of(255, 1), qoi), 0n)
    const repeated = Uint8Array.of(7, 7, 7, 7)
    assert.equal(rle_encode(repeated, new Uint8Array(repeated.length)), 2n)
    assert.equal(rle_encode(repeated, repeated), 0n)
    assert.equal(rle_encode(qoi, qoi), 0n)
    assert.equal(rle_encode(qoi, new Uint8Array(1)), 0n)
    checkRle(rle_encode, rle_decode)
    for (const [input, width, expected] of [
      [[1e16, 1, 1], 1, [1e16, 1, 1]],
      [[1e308, 1e308, 1], 1, [1e308, 1e308, 1]],
      [[1e16, 1, 1, 1], 2, [1e16, 5e15, 1, 1]],
      [[1, 1e16, 1, 1, 1], 2, [1, 5e15, 5e15, 1, 1]],
    ]) {
      const source = Float64Array.from(input)
      for (const mean of [moving_mean, js.moving]) {
        const output = new Float64Array(input.length)
        assert.equal(Number(mean(source, output, width)), input.length)
        assert.deepEqual([...output], expected)
      }
    }
    // Overflow in a previous block must not poison later windows.
    for (const mean of [moving_mean, js.moving]) {
      const source = Float64Array.of(1e308, 1e308, 3, 5, 7)
      const output = new Float64Array(source.length)
      assert.equal(Number(mean(source, output, 2)), source.length)
      assert.deepEqual([...output.slice(3)], [4, 6])
    }
    for (const n of [1, 2, 7, 31, 32, 33, 63, 64, 65, 254, 255, 256, 513, 4097]) {
      const src = Uint8Array.from({ length: n + 2 }, (_, i) => (i * 71) % 17).subarray(1, n + 1)
      assert.equal(count_lf(src), BigInt(js.lines(src)))
      const data = Float64Array.from(src)
      const output = new Float64Array(n + 2).fill(-1)
      for (const w of [1, 3, 32, n + 1]) {
        const ref = new Float64Array(n)
        js.moving(data, ref, w)
        // Independent direct sums over the active window on small integer cases.
        if (n <= 65) {
          for (let i = 0; i < n; i++) {
            const window = data.subarray(Math.max(0, i + 1 - w), i + 1)
            assert.equal(ref[i], window.reduce((a, b) => a + b, 0) / window.length)
          }
        }
        assert.equal(moving_mean(data, output.subarray(1, n + 1), w), BigInt(n))
        assert.deepEqual(output.subarray(1, n + 1), ref)
        assert.equal(output[n + 1], -1)
        assert.equal(output[0], -1)
      }
      for (const input of [src, src.slice().fill(7)]) {
        const encoded = new Uint8Array(2 * n)
        const ref = new Uint8Array(2 * n)
        const size = js.encode(input, ref)
        assert.equal(rle_encode(input, encoded), BigInt(size))
        assert.deepEqual(encoded, ref)
        const decoded = new Uint8Array(n)
        assert.equal(rle_decode(encoded.subarray(0, size), decoded), BigInt(n))
        assert.deepEqual(input, decoded)

        // Decode into an offset view with spare capacity. Only the returned prefix may change.
        const padded = new Uint8Array(n + 4).fill(0x7f)
        const view = padded.subarray(1, n + 3)
        assert.equal(rle_decode(encoded.subarray(0, size), view), BigInt(n))
        assert.deepEqual(view.subarray(0, n), input)
        assert.equal(padded[0], 0x7f)
        assert.deepEqual([...padded.subarray(n + 1)], [0x7f, 0x7f, 0x7f])
      }
    }
  }),
)
await denial()
console.log("5801 before/after load, slice guards and four kernels passed")

const direct = Uint8Array.from({ length: 100 }, (_, i) => i % 11 === 0 ? 10 : 32).subarray(1, 99)
assert.equal(await run(scanSource(direct)), BigInt(js.lines(direct)))
console.log("Zig named source import passed")

await import("./pixels.mjs")
