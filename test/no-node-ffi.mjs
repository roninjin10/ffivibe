// Preloaded by cli.mjs to simulate Node without node:ffi. Runs no benchmarks and writes no files.
import childProcess from "node:child_process"
import fs from "node:fs"
import { syncBuiltinESMExports } from "node:module"

childProcess.spawnSync = (tool, flags) => {
  if (flags.includes("require('node:ffi')")) return { status: 1 }
  if (tool === "bun" && flags.includes("bench/run.mjs")) {
    const result = { runtime: "Bun stub", platform: "linux", arch: "x64", cpu: "stub", rows: [] }
    return { status: 0, stdout: JSON.stringify(result) }
  }
  throw Error("Unexpected command: " + [tool, ...flags].join(" "))
}
fs.writeFileSync = (path) => {
  console.error("STUB WRITE " + path)
}
syncBuiltinESMExports()
