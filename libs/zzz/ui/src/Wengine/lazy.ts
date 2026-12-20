import { lazy } from 'react'

export const WengineSelectionModal = lazy(() =>
  import('./WengineSelectionModal.js').then(({ WengineSelectionModal }) => ({
    default: WengineSelectionModal,
  }))
)
export const WengineEditor = lazy(() =>
  import('./WengineEditor.js').then(({ WengineEditor }) => ({
    default: WengineEditor,
  }))
)
