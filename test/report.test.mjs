import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { validateResults } from "../bench/report.mjs"

const evidence = JSON.parse(readFileSync(new URL("../docs/evidence/benchmarks.json", import.meta.url)))

test("both saved runtimes reproduce the four reported kernel measurements", () => {
  validateResults(evidence, true)
  // Node FFI is optional for local runs that do not update evidence.
  validateResults(evidence.slice(0, 1), false)
})

for (const [label, corrupt, error] of [
  ["incomplete run", (r) => r.pop(), /runtimes/],
  ["different platform", (r) => (r[1].arch += "-other"), /host/],
  ["smoke snapshot", (r) => (r[0].smoke = true), /smoke/],
  ["missing kernel", (r) => r[0].rows.pop(), /kernels/],
  ["truncated pairs", (r) => r[1].rows[2].ffiNs.pop(), /Rust RLE ffiNs/],
  ["invalid time", (r) => (r[0].rows[1].jsNs[0] = 0), /Zig LF scan jsNs/],
  ["stale ratio", (r) => (r[1].rows[3].speedup += 1), /Go mean 64 speedup/],
  ["stale tiny call", (r) => (r[0].rows[0].tinyNs += 1), /C grayscale tinyNs/],
]) {
  test("reject " + label, () => {
    const data = structuredClone(evidence)
    corrupt(data)
    assert.throws(() => validateResults(data, true), error)
  })
}

test("a local smoke run uses three pairs per kernel", () => {
  const data = structuredClone(evidence.slice(0, 1))
  Object.assign(data[0], { smoke: true, repeats: 3 })
  for (const row of data[0].rows) {
    Object.assign(row, {
      ffiNs: [8, 4, 2], jsNs: [2, 8, 16], smallNs: [3, 1, 2],
      nativeMBps: row.bytes * 250, jsMBps: row.bytes * 125, speedup: 2, tinyNs: 2,
    })
  }
  validateResults(data, false)
})
