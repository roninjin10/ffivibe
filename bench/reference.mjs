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
  // Same block algorithm as native/go/compute.go, so results match exactly.
  const n = src.length
  if (!Number.isInteger(width) || width <= 0 || out.length < n) return 0
  const first = Math.min(n, width)
  let head = 0
  for (let i = 0; i < first; i++) {
    head += src[i]
    out[i] = head / (i + 1)
  }
  for (let start = width; start < n; start += width) {
    const end = Math.min(start + width, n)
    let tail = 0
    for (let i = start + width - 1; i >= start; i--) {
      if (i < end) out[i] = tail
      tail += src[i - width]
    }
    head = 0
    for (let i = start; i < end; i++) {
      head += src[i]
      out[i] = (out[i] + head) / width
    }
  }
  return src.length
}
