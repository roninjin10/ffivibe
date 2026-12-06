// Plain JS baselines. Each writes into storage provided by the caller.
export function gray(src, out) {
  let sum = 0,
    min = 255,
    max = 0
  for (let i = 0, j = 0; i < src.length; i += 4, j++) {
    const y = (77 * src[i] + 150 * src[i + 1] + 29 * src[i + 2] + 128) >>> 8
    out[j] = y
    sum += y
    min = Math.min(y, min)
    max = Math.max(y, max)
  }
  return { sum: BigInt(sum), min, max }
}

export function lines(src) {
  let n = 0
  for (let i = 0; i < src.length; i++) n += +(src[i] === 10)
  return n
}

export function encode(src, out) {
  let j = 0
  for (let i = 0; i < src.length; ) {
    const value = src[i++]
    let count = 1
    while (count < 255 && i < src.length && src[i] === value) {
      i++
      count++
    }
    out[j++] = count
    out[j++] = value
  }
  return j
}

export function moving(src, out, width) {
  let sum = 0
  for (let i = 0; i < src.length; i++) {
    sum += src[i]
    if (i >= width) sum -= src[i - width]
    out[i] = sum / Math.min(width, i + 1)
  }
  return src.length
}
