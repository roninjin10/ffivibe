import assert from "node:assert/strict"
import { ImageHeader, ImageStats, layoutAt } from "../dist/imgcodec.js"
import * as E from "effect/Effect"
import { Capability } from "vibelang-runtime/ffi"

export function inspect() {
  let i = 0
  for (const [name, schema] of Object.entries({ ImageHeader, ImageStats })) {
    const { size, align, offsets } = schema
    const actual = [size, align, ...Object.values(offsets)]
    assert.deepEqual(
      actual,
      actual.map(() => layoutAt(i++)),
      name,
    )
    console.log(name, JSON.stringify({ size, align, offsets }))
  }
  assert.equal(layoutAt(i), 0xffffffff)
}
if (import.meta.main) await E.runPromise(E.provide(E.sync(inspect), Capability.allowAll))
