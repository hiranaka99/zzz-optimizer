import { clamp } from '@genshin-optimizer/common/util'

export type Color = {
  r: number
  g: number
  b: number
  a?: number | undefined
}

export function lighterColor(color: Color, value = 10) {
  return modColor(color, value)
}

export function darkerColor(color: Color, value = 10) {
  return modColor(color, -value)
}
export function modColor(color: Color, value = 10) {
  const { r, g, b, a } = color
  return {
    r: clamp(r + value, 0, 255),
    g: clamp(g + value, 0, 255),
    b: clamp(b + value, 0, 255),
    a,
  }
}
