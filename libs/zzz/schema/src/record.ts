/** zodBoundedNumber with the lower bound as its fallback. */
export function boundedNumber(value: unknown, min: number, max: number) {
  return typeof value === 'number' && value >= min && value <= max ? value : min
}

/** Milliseconds since 1970, as from `Date.now()`, that a `Date` can show. */
export function isTimestamp(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= 8.64e15
  )
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Whether a stored string key is non-empty and missing from `allowed`. */
export function isUnknownKey(value: unknown, allowed: ReadonlySet<unknown>) {
  return (
    typeof value === 'string' && value.trim().length > 0 && !allowed.has(value)
  )
}
