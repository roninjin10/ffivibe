import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const bin = "bin/ffivibe.mjs";
const cli = (...args) => execFileSync(process.execPath, [bin, ...args], { encoding: "utf8" });

test("Docs: Running `ffivibe prompt` prints the agent guide from SKILL.md.", () => {
  assert.equal(cli("prompt"), readFileSync("SKILL.md", "utf8"));
});

test("Docs: Passing a read-only buffer to a mutable FFI slice fails with EK8105.", () => {
  const result = spawnSync("node_modules/.bin/vibe", [
    "--ignoreConfig", "--noEmit", "--pretty", "false", "--skipLibCheck",
    "--module", "NodeNext", "--target", "ES2022", "--strict", "test/negative/readonly.vibe",
  ], { encoding: "utf8" });
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stdout, /readonly\.vibe\(5,20\): error EK8105: Cannot pass immutable buffer/);
});
