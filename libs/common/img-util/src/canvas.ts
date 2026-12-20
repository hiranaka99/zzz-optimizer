import type { Color } from './color'

export function drawline(
  canvas: HTMLCanvasElement,
  a: number,
  color: Color,
  xaxis = true
) {
  const width = canvas.width
  const height = canvas.height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = `rgba(${color.r},${color.g},${color.b},${
    color.a ? color.a / 255 : 1
  })`
  xaxis ? ctx.fillRect(a, 0, 1, height) : ctx.fillRect(0, a, width, 1)

  return canvas
}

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
