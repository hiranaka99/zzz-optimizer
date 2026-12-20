// Preserve the original match order without a one-sided sort comparator.
// The newest copy at the requested location wins, then other locations
// follow in inventory order.
export function prioritizeLocation<T extends { location: string }>(
  candidates: T[],
  location: string
) {
  if (candidates.length < 2) return candidates
  const preferred: T[] = []
  const others: T[] = []
  for (const candidate of candidates)
    (candidate.location === location ? preferred : others).push(candidate)
  return preferred.reverse().concat(others)
}
