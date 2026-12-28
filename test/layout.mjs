import assert from "node:assert/strict"
import { ImageHeader, ImageStats, layoutAt } from "../dist/imgcodec.js"
import * as E from "effect/Effect"
import { Capability } from "vibelang-runtime/ffi"

export function inspect(header = ImageHeader) {
  let i = 0
  for (const [name, schema, fields] of [
    ["ImageHeader", header, ["width", "height", "channels", "flags"]],
    ["ImageStats", ImageStats, ["sum", "min", "max"]],
  ]) {
    const { size, align, offsets } = schema
    assert.equal(size % align, 0, `${name}: size must be a multiple of align`)
    assert.deepEqual(Object.keys(offsets).sort(), [...fields].sort(), `${name}: fields`)
    const fieldOffsets = fields.map((field) => offsets[field])
    for (let j = 0; j < fieldOffsets.length; j++) {
      assert.ok(fieldOffsets[j] < size, `${name}: field offset ${j} must be below size`)
      if (j > 0) {
        assert.ok(
          fieldOffsets[j - 1] < fieldOffsets[j],
          `${name}: field offsets must be strictly increasing`,
        )
      }
    }
    const actual = [size, align, ...fieldOffsets]
    assert.deepEqual(
      actual,
      actual.map(() => layoutAt(i++)),
      name,
    )
    console.log(name, JSON.stringify({ size, align, offsets }))
  }
  assert.equal(layoutAt(i), 0xffffffff)
}
if (import.meta.main) await E.runPromise(E.provide(E.sync(() => inspect()), Capability.allowAll))
