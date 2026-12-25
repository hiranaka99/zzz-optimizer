import { useState } from 'react'

// These say nothing about the stats or the wearer of a piece of gear.
const unusedFields = new Set(['lock', 'trash', 'addedDate'])
const signature = (input: object) =>
  JSON.stringify(input, (field, value) =>
    unusedFields.has(field) ? undefined : value
  )

function keepUnchanged<Input extends { key: string }>(
  previous: readonly Input[],
  next: readonly Input[]
): readonly Input[] {
  const old = new Map(previous.map((input) => [input.key, input]))
  const kept = next.map((input) => {
    const before = old.get(input.key)
    return before && signature(before) === signature(input) ? before : input
  })
  return kept.length === previous.length &&
    kept.every((input, i) => input === previous[i])
    ? previous
    : kept
}

/**
 * Keeps the object of each input in which nothing that counts has changed, and
 * the whole array if that is all of them, for `useUpgradeWork`. A kept object
 * can have an outdated `lock`, `trash` or `addedDate`, so don't show those.
 * @param next Memoized
 */
export function useUnchanged<Input extends { key: string }>(
  next: readonly Input[]
): readonly Input[] {
  const [last, setLast] = useState({ next, kept: next })
  if (last.next === next) return last.kept
  const kept = keepUnchanged(last.kept, next)
  setLast({ next, kept })
  return kept
}
