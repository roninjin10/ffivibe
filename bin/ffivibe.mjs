#!/usr/bin/env node
import { spawnSync } from "node:child_process"
import { readFileSync, mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { report } from "../bench/report.mjs"

process.chdir(fileURLToPath(new URL("../", import.meta.url)))
process.env.VIBE_FFI_LIBRARY_PATH = process.cwd() + "/dist"
const [cmd = "help", ...args] = process.argv.slice(2)
const usage = `ffivibe • VibeLang 0.0.16 / VIP-81
  check    Type-check source and require EK8101 through EK8105
  build    Compile native libraries, ESM and declarations
  test     Check diagnostics, TypeScript and native behavior after build
  bench    Compare JS and FFI after build [--smoke | --write]
  inspect  Verify and print layouts after build
  prompt   Print the agent guide`

function run(tool, flags, capture = false) {
  const result = spawnSync(tool, flags, {
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    if (capture) console.error(result.stdout)
    throw Error(tool + " failed (" + (result.signal ?? result.status) + ")")
  }
  return result.stdout
}
function check() {
  const vibe = "node_modules/.bin/vibe"
  run(vibe, ["--noEmit"])
  const expected = {
    map: 8101,
    recursive: 8102,
    namespace: 8103,
    unknown: 8103,
    mismatch: 8103,
    rust: 8103,
    go: 8103,
    pure: 8104,
    readonly: 8105,
  }
  for (const [name, code] of Object.entries(expected)) {
    const bad = spawnSync(
      vibe,
      [
        "--ignoreConfig",
        "--noEmit",
        "--pretty",
        "false",
        "--skipLibCheck",
        "--module",
        "NodeNext",
        "--target",
        "ES2022",
        "--strict",
        "test/negative/" + name + ".vibe",
      ],
      { encoding: "utf8" },
    )
    const output = bad.stdout + bad.stderr
    if (!bad.status) throw Error("Expected negative compiler diagnostic for " + name)
    const match = output
      .split("\n")
      .find((line) => line.includes(name + ".vibe(") && line.includes("EK" + code))
    if (!match) throw Error("Missing EK" + code + " for " + name + "\n" + output)
    console.log(match)
  }
}
function runtimes(requireNode = false) {
  const list = [["bun", []]]
  const probe = spawnSync(process.execPath, ["--experimental-ffi", "-e", "require('node:ffi')"], {
    encoding: "utf8",
  })
  if (probe.error) throw probe.error
  const badFlag = probe.status === 9 && /: bad option: --experimental-ffi$/m.test(probe.stderr)
  const missingModule =
    probe.status === 1 &&
    /\[ERR_UNKNOWN_BUILTIN_MODULE\]: No such built-in module: node:ffi$/m.test(probe.stderr)
  if (probe.status === 0) list.push([process.execPath, ["--experimental-ffi"]])
  else if (!badFlag && !missingModule)
    throw Error(`Node FFI probe failed (${probe.signal ?? probe.status})\n${probe.stderr ?? ""}`)
  else if (process.env.CI) throw Error("CI requires Node with --experimental-ffi")
  else if (requireNode) throw Error("bench --write requires Node with --experimental-ffi")
  else console.warn("Skipping Node because node:ffi is unavailable")
  return list
}
function main() {
  if (args.length && (cmd !== "bench" || args.length !== 1 || !["--smoke", "--write"].includes(args[0])))
    throw Error(usage)
  switch (cmd) {
    case "help":
    case "-h":
    case "--help":
      return console.log(usage)
    case "prompt":
      return process.stdout.write(readFileSync("SKILL.md"))
    case "check":
      return check()
    case "build":
      return run("bash", ["scripts/build.sh"])
    case "inspect":
      return run("bun", ["test/layout.mjs"])
    case "test":
      check()
      run("node_modules/.bin/tsc", ["-p", "test"])
      run(process.execPath, ["test/cli.mjs"])
      run(process.execPath, ["--test", "test/docs.test.mjs", "test/report.test.mjs"])
      for (const [tool, flags] of runtimes()) {
        console.log(tool, ...flags)
        run(tool, [...flags, "test/runtime.mjs"])
        run(tool, [...flags, "test/consumer.ts"])
      }
      return
    case "bench": {
      const save = args.includes("--write")
      const results = runtimes(save).map(([tool, flags]) =>
        JSON.parse(run(tool, [...flags, "bench/run.mjs", ...args], true)),
      )
      if (save) mkdirSync("docs/evidence", { recursive: true })
      return report(results, save)
    }
    default:
      throw Error(usage)
  }
}
try {
  main()
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
