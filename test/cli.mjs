import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const cli = fileURLToPath(new URL("../bin/ffivibe.mjs", import.meta.url))
const stub = new URL("./no-node-ffi.mjs", import.meta.url).href
const env = { ...process.env }
delete env.CI
const bench = (flag) =>
  spawnSync(process.execPath, ["--import", stub, cli, "bench", flag], { encoding: "utf8", env })

const write = bench("--write")
assert.equal(write.error, undefined)
assert.equal(write.status, 1, write.stdout + write.stderr)
assert.match(write.stderr, /bench --write requires Node/)
assert.doesNotMatch(write.stderr, /STUB WRITE/)
assert.equal(write.stdout, "")

const smoke = bench("--smoke")
assert.equal(smoke.error, undefined)
assert.equal(smoke.status, 0, smoke.stdout + smoke.stderr)
assert.match(smoke.stderr, /Skipping Node/)
assert.match(smoke.stdout, /# FfiVibe measurements/)
assert.doesNotMatch(smoke.stderr, /STUB WRITE/)
console.log("Benchmark evidence guard passed")
