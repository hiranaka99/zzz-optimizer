import { lazy } from 'react'

export * from './CompactDiscCard'
export * from './DiscCard'
export * from './DiscEditor'
export * from './DiscFilterDisplay'
export * from './DiscInventory'
export * from './DiscMainStatGroup'
export * from './DiscRarityDropdown'
export * from './DiscRowCard'
export * from './DiscSetAutocomplete'
export * from './DiscSetCardCompact'
export * from './DiscTrans'
export * from './StatMultiAutocomplete'
export * from './useDiscMove'

export const DiscSwapModal = lazy(() =>
  import('./DiscSwapModal.js').then(({ DiscSwapModal }) => ({
    default: DiscSwapModal,
  }))
)
