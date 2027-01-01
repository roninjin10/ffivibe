import assert from "node:assert/strict"

// Each byte is one code unit. Greedy matches partition runs at the wire limit.
function encodeModel(bytes) {
  const runs = String.fromCharCode(...bytes).match(/(.)\1{0,254}/gs)
  return runs.flatMap((run) => [run.length, run.charCodeAt(0)])
}

// Expand records independently of the destination, including adjacent equal values.
function decodeModel(bytes) {
  if (bytes.length % 2) return null
  const output = []
  for (let i = 0; i < bytes.length; i += 2) {
    if (!bytes[i]) return null
    output.push(...Array(bytes[i]).fill(bytes[i + 1]))
  }
  return output
}

function* words(prefix = []) {
  if (prefix.length) yield prefix
  if (prefix.length < 6) {
    for (const byte of [0, 1, 2, 3]) yield* words([...prefix, byte])
  }
}

// delta is the destination's start relative to the source in one padded buffer.
function check(fn, name, input, expected, cap, delta = input.length + 1) {
  const from = 1 + Math.max(0, -delta)
  const to = from + delta
  const storage = new Uint8Array(Math.max(from + input.length, to + cap) + 1).fill(0xa5)
  storage.set(input, from)
  const want = storage.slice()
  const src = storage.subarray(from, from + input.length)
  const dst = storage.subarray(to, to + cap)
  const success = expected !== null && expected.length <= cap
  if (success) {
    want.set(expected, to)
    // A missed write must be visible even when its value equals the padding.
    for (let i = 0; i < expected.length; i++) dst[i] = expected[i] ^ 0xff
  }
  const size = fn(src, dst)
  const sample = input.length <= 12 ? input : `${input.slice(0, 4)},… (${input.length} bytes)`
  const where = `${name} [${sample}] cap=${cap} delta=${delta}`
  assert.equal(size, success ? BigInt(expected.length) : 0n, where)
  if (success) {
    assert.deepEqual(storage, want, where)
  } else {
    // Partial output is unspecified on failure. Everything outside the view is protected.
    assert.deepEqual(storage.subarray(0, to), want.subarray(0, to), where)
    assert.deepEqual(storage.subarray(to + cap), want.subarray(to + cap), where)
  }
}

export function checkRle(encode, decode) {
  // All 5,460 nonempty words through length six, treated as both raw and wire bytes.
  // Even the worst case (all singleton runs) has one spare byte at the largest cap.
  for (const input of words()) {
    const encoded = encodeModel(input)
    const decoded = decodeModel(input)
    for (let cap = 1; cap <= 2 * input.length + 1; cap++) {
      check(encode, "encode", input, encoded, cap)
      check(decode, "decode", input, decoded, cap)
    }
  }

  // Cover every legal (count, value) pair once in 255 exact-fit streams.
  // Consecutive values differ, so each record must be a separate run.
  for (let count = 1; count <= 255; count++) {
    const raw = new Uint8Array(256 * count)
    const wire = []
    for (let value = 0; value < 256; value++) {
      wire.push(count, value)
      raw.fill(value, value * count, (value + 1) * count)
    }
    check(encode, "encode", raw, wire, wire.length)
    check(decode, "decode", wire, raw, raw.length)
  }

  // Force a transition on both sides of a long run, including exact multiples of 255.
  for (const length of [254, 255, 256, 509, 510, 511]) {
    const input = [0, ...Array(length).fill(255), 10, 10]
    const encoded = encodeModel(input)
    for (const spare of [-1, 0, 1]) {
      check(encode, "encode", input, encoded, encoded.length + spare)
      check(decode, "decode", encoded, input, input.length + spare)
    }
  }

  // Slide a generously sized destination from just touching on the left to just
  // touching on the right. Even overlap confined to spare capacity must fail.
  const raw = [0, 0, 255, 255, 255]
  const wire = [2, 0, 3, 255]
  for (const [fn, name, input, output] of [
    [encode, "encode", raw, wire],
    [decode, "decode", wire, raw],
  ]) {
    const cap = output.length + 2
    for (let delta = -cap; delta <= input.length; delta++) {
      const adjacent = delta === -cap || delta === input.length
      check(fn, name, input, adjacent ? output : null, cap, delta)
    }
  }
}
