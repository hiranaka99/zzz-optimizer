import { useEffect } from 'react'

/** Restore focus without scrolling to gear that changed position after an edit. */
export function ReturnFocus() {
  useEffect(() => {
    // This runs before the dialog takes the focus.
    const previous = document.activeElement
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [])
  return null
}
