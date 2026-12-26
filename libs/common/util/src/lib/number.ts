export const clamp = (val: number, low: number, high: number) => {
  if (val < low) return low
  if (val > high) return high
  return val
}

export function toPercent(number: number, statKey: string) {
  if (statKey.endsWith('_')) return number * 100
  return number
}
export function toDecimal(number: number, statKey: string) {
  if (statKey.endsWith('_')) return number / 100
  return number
}
export function fixFloat(val: number, precision = 100, factor = 1) {
  return Math.round(val * precision) / (precision / factor)
}
