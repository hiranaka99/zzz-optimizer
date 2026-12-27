import { useMemo } from 'react'

/** Keep the same reference across equivalent immutable snapshots.
 * Supply a key for values that JSON cannot represent, such as sets. */
export function useStableValue<T>(
  value: T,
  serialize: (value: T) => string | undefined = JSON.stringify
) {
  const key = useMemo(() => serialize(value), [value, serialize])
  // biome-ignore lint/correctness/useExhaustiveDependencies: the serialized key defines equality across snapshots.
  return useMemo(() => value, [key])
}
