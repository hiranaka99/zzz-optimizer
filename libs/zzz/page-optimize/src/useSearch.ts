import { createContext, useContext, useSyncExternalStore } from 'react'
import type { Search, SearchSnapshot } from './search'

export const SearchContext = createContext<Search | null>(null)

export function useSearch() {
  const search = useContext(SearchContext)
  if (!search) throw new Error('Missing SearchContext')
  return search
}

/**
 * Subscribe to one part of the Search, as progress changes many times a second.
 * Select a value that is already in the snapshot, or a primitive.
 */
export function useSearchState<T>(select: (state: SearchSnapshot) => T) {
  const search = useSearch()
  return useSyncExternalStore(search.subscribe, () => select(search.get()))
}
