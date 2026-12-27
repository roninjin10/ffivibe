import assert from "node:assert/strict"
import * as E from "effect/Effect"
import { Capability } from "vibelang-runtime/ffi"
import { ImageStats, decode, grayscale } from "../dist/imgcodec.js"

const seed = Number(process.env.PIXELS_SEED ?? 20257) >>> 0
const run = (program) => E.runPromise(E.provide(program, Capability.allowAll))

async function check(name, body) {
  try {
    await body()
  } catch (cause) {
    const replay = `replay with PIXELS_SEED=${seed} and the same test command`
    throw new Error(`pixels: ${name}; ${replay}\n${cause?.message ?? cause}`, { cause })
  }
}

function noise(length, salt) {
  let state = (seed + salt) >>> 0
  return Uint8Array.from({ length }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state >>> 24
  })
}

// Scalar model: weighted average in real arithmetic, rounded half up.
function model(rgba) {
  const gray = Array.from({ length: rgba.length / 4 }, (_, i) => {
    const [r, g, b] = rgba.subarray(i * 4, i * 4 + 3)
    return Math.round((77 * r + 150 * g + 29 * b) / 256)
  })
  const sum = BigInt(gray.reduce((a, b) => a + b, 0))
  return { gray, stats: { sum, min: Math.min(...gray), max: Math.max(...gray) } }
}

function same(actual, expected, where) {
  assert.equal(actual.length, expected.length, `${where}: length`)
  const at = expected.findIndex((value, i) => value !== actual[i])
  assert.equal(at, -1, `${where}: byte ${at} is ${actual[at]}, expected ${expected[at]}`)
}

function header(width, height, channels, flags) {
  const bytes = Uint8Array.of(113, 111, 105, 102, 0, 0, 0, 0, 0, 0, 0, 0, channels, flags)
  const view = new DataView(bytes.buffer)
  view.setUint32(4, width)
  view.setUint32(8, height)
  return bytes
}

// Parse from an odd offset with unrelated bytes on both sides.
async function dimensions(width, height, channels, flags) {
  const file = noise(40, width)
  file.set(header(width, height, channels, flags), 3)
  const before = file.slice()
  const parsed = await run(decode(file.subarray(3, 33)))
  assert.deepEqual(parsed.header, { width, height, channels, flags })
  assert.equal(parsed.pixels, BigInt(width) * BigInt(height))
  same(file, before, "header input")
  return parsed
}

// Distinct bytes catch swapped dimensions or byte order; the others cross 2^31 and 2^32.
for (const [width, height, channels, flags] of [
  [0x01020304, 0x05060708, 3, 0],
  [0x80000000, 1, 4, 0],
  [0x00010000, 0x00010000, 3, 1],
]) {
  await check(`header ${width}x${height} channels=${channels} flags=${flags}`, () =>
    dimensions(width, height, channels, flags),
  )
}

// Each channel alone pins its weight and rounding; equal channels must be the identity.
await check("channel ramps and alpha", () =>
  run(
    E.sync(() => {
      const ramps = new Uint8Array(4 * 256 * 4)
      for (let i = 0; i < 1024; i++) {
        const row = i >> 8
        for (let c = 0; c < 3; c++) if (row === c || row === 3) ramps[i * 4 + c] = i & 255
        ramps[i * 4 + 3] = (i * 37) & 255
      }
      const flipped = ramps.map((value, i) => (i % 4 === 3 ? 255 - value : value))
      const expected = model(ramps)
      const stats = ImageStats.alloc()
      for (const [name, image] of Object.entries({ ramps, flipped })) {
        const out = new Uint8Array(1024)
        assert.equal(grayscale(image, out, stats), 1)
        same(out, expected.gray, name)
        same(out.subarray(768), Array.from({ length: 256 }, (_, i) => i), `${name} gray axis`)
        assert.deepEqual(ImageStats.read(stats), expected.stats)
      }
    }),
  ),
)

// Convert a padded surface row by row, then the packed image in one call.
// Sizes straddle 16-pixel blocks so vectorized loops also meet their scalar tails.
for (const [width, height] of [[1, 1], [15, 3], [16, 2], [17, 5], [33, 31]]) {
  await check(`image ${width}x${height}`, async () => {
    const parsed = await dimensions(width, height, 4, 0)
    await run(
      E.sync(() => {
        const stride = width * 4 + 12
        const surface = noise(5 + stride * height, width * 65537 + height)
        const before = surface.slice()
        const outStride = width + 3
        const out = new Uint8Array(1 + outStride * height).fill(0xa5)
        const expected = out.slice()
        const packed = new Uint8Array(Number(parsed.pixels) * 4)
        const stats = ImageStats.alloc()
        const total = { sum: 0n, min: 255, max: 0 }

        for (let y = 0; y < height; y++) {
          const start = 5 + y * stride
          const row = surface.subarray(start, start + width * 4)
          const at = 1 + y * outStride
          const want = model(row)
          packed.set(row, y * width * 4)
          expected.set(want.gray, at)
          assert.equal(grayscale(row, out.subarray(at, at + outStride), stats), 1)
          // Checking the whole surface each time also covers padding and neighboring rows.
          same(out, expected, `after row ${y}`)
          const got = ImageStats.read(stats)
          assert.deepEqual(got, want.stats)
          total.sum += got.sum
          total.min = Math.min(total.min, got.min)
          total.max = Math.max(total.max, got.max)
        }

        const whole = new Uint8Array(width * height)
        assert.equal(grayscale(packed, whole, stats), 1)
        same(whole, model(packed).gray, "packed image")
        assert.deepEqual(ImageStats.read(stats), total)
        same(surface, before, "source surface")
      }),
    )
  })
}
console.log(`Image dimensions, pixels and padded views passed (seed ${seed})`)
