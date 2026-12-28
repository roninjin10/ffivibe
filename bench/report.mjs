import assert from "node:assert/strict"
import { writeFileSync } from "node:fs"

const kernels = ["C grayscale", "Zig LF scan", "Rust RLE", "Go mean 64"]
const median = (xs) => xs.toSorted((a, b) => a - b)[Math.floor(xs.length / 2)]

export function validateResults(results, save) {
  const expected = save || results.length > 1 ? ["Bun", "Node"] : ["Bun"]
  assert.deepEqual(results.map((r) => r.runtime.split(" ")[0]), expected, "benchmark runtimes")
  const { platform, arch, cpu, smoke } = results[0]
  if (save) assert.equal(smoke, false, "cannot save smoke measurements")
  const repeats = smoke ? 3 : 11
  for (const result of results) {
    assert.deepEqual([result.platform, result.arch, result.cpu], [platform, arch, cpu], "benchmark host")
    assert.equal(result.smoke, smoke, "inconsistent smoke mode")
    assert.equal(result.repeats, repeats, "repeat count")
    assert.deepEqual(result.rows.map((r) => r.kernel), kernels, "benchmark kernels")
    for (const row of result.rows) {
      for (const key of ["ffiNs", "jsNs", "smallNs"]) {
        const samples = row[key]
        assert.ok(Array.isArray(samples) && samples.length === repeats &&
          samples.every((x) => Number.isFinite(x) && x > 0), row.kernel + " " + key)
      }
      const native = median(row.ffiNs)
      const js = median(row.jsNs)
      assert.ok(Number.isSafeInteger(row.bytes) && row.bytes > 0, row.kernel + " bytes")
      assert.equal(row.nativeMBps, (row.bytes * 1000) / native, row.kernel + " nativeMBps")
      assert.equal(row.jsMBps, (row.bytes * 1000) / js, row.kernel + " jsMBps")
      assert.equal(row.speedup, js / native, row.kernel + " speedup")
      assert.equal(row.tinyNs, median(row.smallNs), row.kernel + " tinyNs")
    }
  }
}

export function report(results, save) {
  validateResults(results, save)
  const lines = [
    "# FfiVibe measurements",
    "",
    "Runtime | Kernel | Input bytes | Native MB/s | JS MB/s | JS time / native time | Tiny call ns",
    "---|---|---:|---:|---:|---:|---:",
  ]
  for (const { runtime, rows } of results)
    for (const r of rows)
      lines.push(
        [
          runtime,
          r.kernel,
          r.bytes,
          r.nativeMBps.toFixed(1),
          r.jsMBps.toFixed(1),
          r.speedup.toFixed(2) + "×",
          r.tinyNs.toFixed(1),
        ].join(" | "),
      )
  console.log(lines.join("\n"))
  if (!save) return
  lines.push(
    "",
    "Run `npm run bench -- --write` after building. This snapshot used " +
      results[0].platform +
      " " +
      results[0].arch +
      " on " +
      results[0].cpu +
      ".",
    "",
    "Each row reports median elapsed time over 11 alternating-order pairs after eight warm-up pairs. Throughput counts input bytes in decimal MB. The ratio is JS time divided by native time. Values below one favor JS. See [raw samples in nanoseconds](benchmarks.json).",
    "",
    "Tiny calls time batches of 10,000 one-pixel, one-byte or one-double calls inside a granted fiber. They include loop, wrapper, authorization, argument conversion and minimal native work. No layer setup, first load, compilation or allocation of output buffers is timed.",
    "",
    "Inputs use a fixed LCG seed of 12345. RLE uses eight-byte runs, the LF scanner sees uniform bytes, and the mean uses byte-valued doubles. Both implementations reuse output storage. C returns sum and extrema through a struct, JS returns an object. Full outputs are checked before and after timing. Shared CPU scheduling and runtime warm-up can move these numbers. No speed threshold gates CI.",
  )
  writeFileSync("docs/evidence/benchmarks.md", lines.join("\n") + "\n")
  writeFileSync("docs/evidence/benchmarks.json", JSON.stringify(results, null, 2) + "\n")
}
