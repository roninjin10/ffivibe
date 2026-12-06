import * as E from "effect/Effect"
import { Capability } from "vibelang-runtime/ffi"
import { ImageHeader, decode } from "../dist/imgcodec.js"
import { count_lf } from "../dist/fastscan.js"
import { rle_encode } from "../dist/crypto.js"
import { moving_mean } from "../dist/compute.js"

const bytes = Uint8Array.of(113, 111, 105, 102, 0, 0, 0, 2, 0, 0, 0, 3, 3, 0)
const program = E.gen(function* () {
  const { header, pixels } = yield* decode(bytes)
  const h: ImageHeader = header
  const length: bigint = rle_encode(bytes, new Uint8Array(28))
  const lines: bigint = count_lf(bytes)
  const n: bigint = moving_mean(Float64Array.of(1), new Float64Array(1), 1)
  if (h.width !== 2 || pixels !== 6n || length === 0n || lines !== 0n || n !== 1n)
    throw Error("TypeScript consumer got incorrect native results")
})
await E.runPromise(E.provide(program, Capability.allowAll))
console.log("TypeScript consumer passed")
