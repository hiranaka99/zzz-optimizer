import type { Color } from './color'

export function drawHistogram<T extends HTMLCanvasElement | OffscreenCanvas>(
  canvas: T,
  histogram: number[] | Uint32Array,
  color: Color,
  xaxis = true
): T {
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.fillStyle = `rgba(${color.r},${color.g},${color.b},${
    color.a ? color.a / 255 : 1
  })`
  histogram.forEach((val, i) =>
    xaxis ? ctx.fillRect(i, 0, 1, val) : ctx.fillRect(0, i, val, 1)
  )
  return canvas
}
