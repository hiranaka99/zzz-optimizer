const rangeGen = function* (
  from: number,
  to: number,
  step: number
): Iterable<number> {
  for (let i = from; i <= to; i += step) yield i
}

/** range of [from, to], inclusive */
export function range(from: number, to: number, step = 1): number[] {
  return [...rangeGen(from, to, step)]
}

export function toggleArr<T>(arr: T[], value: T) {
  return arr.includes(value) ? arr.filter((a) => a !== value) : [...arr, value]
}

// Transpose a 2D array
export function transposeArray<T>(arr: T[][]): T[][] {
  return arr[0].map((_, i) => arr.map((row) => row[i]))
}

/** Intended to use with array.filter function to type check against Array<TValue|undefined> -> Array<TValue> */
export function notEmpty<T>(value: T | null | undefined | ''): value is T {
  return value !== null && value !== undefined
}

/**
 * Allow a "smart" toggling of elements within an array.
 * @param allKeys
 * @returns
 */
export function handleMultiSelect<T>(allKeys: T[]) {
  return (arr: T[], v: T): T[] => {
    const len = arr.length
    if (len === allKeys.length) return [v]
    if (len === 1 && arr[0] === v) return [...allKeys]
    return [...new Set(toggleArr(arr, v))]
  }
}
