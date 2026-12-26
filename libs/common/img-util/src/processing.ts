import type { Color } from './color'

// find the longest "line" in an axis.
export function histogramContAnalysis(
  imageData: ImageData,
  color1: Color,
  color2: Color,
  hori = true,
  range = [0, 1]
) {
  const { width, height, data } = imageData
  const max = hori ? width : height
  const first = Math.max(0, Math.ceil(max * range[0]))
  const end = Math.min(max, Math.floor(max * range[1]) + 1)
  const x0 = hori ? first : 0
  const x1 = hori ? end : width
  const y0 = hori ? 0 : first
  const y1 = hori ? height : end
  const longest = new Uint32Array(max)
  // Keep the current run for each bin so both axes can scan in row order.
  const runs = new Uint32Array(max)
  for (let y = y0; y < y1; y++) {
    let p = getPixelIndex(x0, y, width)
    for (let x = x0; x < x1; x++, p += 4) {
      const bin = hori ? x : y
      if (
        data[p] >= color1.r &&
        data[p] <= color2.r &&
        data[p + 1] >= color1.g &&
        data[p + 1] <= color2.g &&
        data[p + 2] >= color1.b &&
        data[p + 2] <= color2.b
      ) {
        const run = ++runs[bin]
        if (run > longest[bin]) longest[bin] = run
      } else runs[bin] = 0
    }
  }
  return longest
}

export function getPixelIndex(x: number, y: number, width: number) {
  return y * (width * 4) + x * 4
}

// find the left most and right most peak of the histogram
export function findHistogramRange(
  histogram: number[] | Uint32Array,
  threshold = 0.7,
  window = 3
) {
  const max = Math.max(...histogram)
  const hMax = max * threshold
  const length = histogram.length
  let a = Number.NEGATIVE_INFINITY
  for (let i = 0; i < length; i++) {
    const maxed = histogram[i] > hMax
    if (!maxed) a = Number.NEGATIVE_INFINITY
    else if (maxed && a < 0) a = i
    else if (maxed && i - a >= window) break
  }
  if (a < 0) a = 0

  let b = Number.POSITIVE_INFINITY
  for (let i = length - 1; i >= 0; i--) {
    const maxed = histogram[i] > hMax
    if (!maxed) b = Number.POSITIVE_INFINITY
    else if (maxed && b > length - 1) b = i
    else if (maxed && b - i >= window) break
  }
  if (b > length - 1) b = length - 1
  return [a, b]
}
