import { useMemo } from 'react'

/** Config validation recreates arrays even when an unrelated filter changes. */
export function useFilterValue<T>(value: T) {
  const key = JSON.stringify(value)
  // biome-ignore lint/correctness/useExhaustiveDependencies: filter equality is by serialized value, not snapshot identity.
  return useMemo(() => value, [key])
}
