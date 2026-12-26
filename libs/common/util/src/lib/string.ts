import { fixFloat } from './number'

/** Cuts off a string that is longer than `max` characters, and adds "…". */
export function shorten(text: string, max: number) {
  // Count characters, so an emoji is never cut in half.
  const start = Array.from(text.slice(0, 2 * max + 2))
  return start.length > max ? `${start.slice(0, max).join('')}…` : text
}

export function levenshteinDistance(str1: string, str2: string) {
  if (!str1.length) return str2.length
  if (!str2.length) return str1.length
  const arr: number[][] = []
  for (let i = 0; i <= str2.length; i++) {
    arr[i] = [i]
    for (let j = 1; j <= str1.length; j++) {
      arr[i][j] =
        i === 0
          ? j
          : Math.min(
              arr[i - 1][j] + 1,
              arr[i][j - 1] + 1,
              arr[i - 1][j - 1] + (str1[j - 1] === str2[i - 1] ? 0 : 1)
            )
    }
  }
  return arr[str2.length][str1.length]
}

export function parseFloatBetter(s: string, precision = 100, factor = 0.01) {
  return fixFloat(+s, precision, factor)
}
