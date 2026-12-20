/** zodBoundedNumber with the lower bound as its fallback. */
export function boundedNumber(value: unknown, min: number, max: number) {
  return typeof value === 'number' && value >= min && value <= max ? value : min
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
