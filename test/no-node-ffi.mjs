// Preloaded by cli.mjs to simulate Node without node:ffi. Runs no benchmarks and writes no files.
import childProcess from "node:child_process"
import fs from "node:fs"
import { syncBuiltinESMExports } from "node:module"

childProcess.spawnSync = (tool, flags) => {
  if (flags.includes("require('node:ffi')")) {
    switch (process.env.FFIVIBE_TEST_PROBE) {
      case "flag":
        return { status: 9, stderr: "node: bad option: --experimental-ffi\n" }
      case "module":
        return { status: 1, stderr: "Error [ERR_UNKNOWN_BUILTIN_MODULE]: No such built-in module: node:ffi\n" }
      case "signal":
        return { status: null, signal: "SIGSEGV", stderr: "" }
      case "spawn":
        return { status: null, error: Error("probe spawn failed") }
      case "failure":
        return { status: 1, stderr: "unexpected probe failure" }
    }
  }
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
