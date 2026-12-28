import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const cli = fileURLToPath(new URL("../bin/ffivibe.mjs", import.meta.url))
const stub = new URL("./no-node-ffi.mjs", import.meta.url).href
const env = { ...process.env }
delete env.CI
const bench = (flag, probe = "flag", environment = env) =>
  spawnSync(process.execPath, ["--import", stub, cli, "bench", flag], {
    encoding: "utf8",
    env: { ...environment, FFIVIBE_TEST_PROBE: probe },
  })

const write = bench("--write")
assert.equal(write.error, undefined)
assert.equal(write.status, 1, write.stdout + write.stderr)
assert.match(write.stderr, /bench --write requires Node/)
assert.doesNotMatch(write.stderr, /STUB WRITE/)
assert.equal(write.stdout, "")

for (const probe of ["flag", "module"]) {
  const smoke = bench("--smoke", probe)
  assert.equal(smoke.error, undefined)
  assert.equal(smoke.status, 0, smoke.stdout + smoke.stderr)
  assert.match(smoke.stderr, /Skipping Node/)
  assert.match(smoke.stdout, /# FfiVibe measurements/)
  assert.equal(smoke.stdout.match(/^Bun stub \| /gm)?.length, 4)
  assert.deepEqual(
    Array.from(smoke.stdout.matchAll(/^Bun stub \| (.+?) \| /gm), (match) => match[1]),
    ["C grayscale", "Zig LF scan", "Rust RLE", "Go mean 64"],
  )
  assert.doesNotMatch(smoke.stderr, /STUB WRITE/)

  const required = bench("--smoke", probe, { ...env, CI: "true" })
  assert.equal(required.error, undefined)
  assert.equal(required.status, 1, required.stdout + required.stderr)
  assert.match(required.stderr, /CI requires Node with --experimental-ffi/)
  assert.doesNotMatch(required.stderr, /Skipping Node|STUB WRITE/)
  assert.equal(required.stdout, "")
}

for (const [probe, expected] of [
  ["signal", /SIGSEGV/],
  ["spawn", /probe spawn failed/],
  ["failure", /unexpected probe failure/],
]) {
  const result = bench("--smoke", probe)
  assert.equal(result.error, undefined)
  assert.equal(result.status, 1, result.stdout + result.stderr)
  assert.match(result.stderr, expected)
  assert.doesNotMatch(result.stderr, /Skipping Node|STUB WRITE/)
  assert.equal(result.stdout, "")
}
console.log("Benchmark evidence guard passed")

// TypeScript can fall back to declarations beside the default JS export.
const declaration = execFileSync(
  process.execPath,
  ["--conditions=types", "--input-type=module", "-e", 'console.log(import.meta.resolve("ffivibe/imgcodec"))'],
  { encoding: "utf8", cwd: new URL("../", import.meta.url) },
)
assert.equal(declaration.trim(), new URL("../dist/imgcodec.d.ts", import.meta.url).href)
