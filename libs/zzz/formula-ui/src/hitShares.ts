/**
 * How much of the total each hit adds, to show next to each other. All have one
 * decimal, so equal hits look equal and the shares can miss 100% by a little.
 * A small share never reads as nothing, nor a large one as everything.
 * @param values What each hit adds
 * @returns undefined for every hit of a total without shares: one of zero, or
 * with a hit below zero, as against more than 100% RES
 */
export function shareTexts(values: readonly number[]): (string | undefined)[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  if (!(total > 0) || !Number.isFinite(total) || values.some((v) => v < 0))
    return values.map(() => undefined)
  return values.map((value) => {
    const share = value / total
    if (share === 0 || share === 1) return `${share * 100}%`
    if (share < 0.0005) return '<0.1%'
    if (share >= 0.9995) return '>99.9%'
    return `${(share * 100).toFixed(1)}%`
  })
}

/**
 * The place of the hit with the largest share, the first one of equal hits.
 * @param counts Leaves out hits, by their place
 * @returns -1 without any hit
 */
export function largestHit(
  values: readonly number[],
  counts: (index: number) => boolean = () => true
): number {
  return values.reduce(
    (best, value, i) =>
      counts(i) && (best < 0 || value > values[best]) ? i : best,
    -1
  )
}
