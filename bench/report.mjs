import { writeFileSync } from "node:fs"

export function report(results, save) {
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
