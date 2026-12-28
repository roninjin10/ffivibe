import { ImageHeader, pixel_count } from "../src/imgcodec.vibe"
import { moving_mean } from "../src/compute.vibe"

const size: 12 = ImageHeader.size
const pixels: bigint = pixel_count(ImageHeader.alloc())
// @ts-expect-error slice<f64> requires Float64Array
moving_mean(new Uint8Array(8), new Float64Array(1), 1)
// @ts-expect-error u64 is bigint
const wrong: number = pixel_count(ImageHeader.alloc())
