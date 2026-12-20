import { useEffect, useState } from 'react'

/**
 * Use the IntersectionObserver API to observe if an element is shown on screen.
 * @param element The HTML element to observe
 * @returns
 */
export function useOnScreen(element?: HTMLElement) {
  const [isOnScreen, setIsOnScreen] = useState(false)
  useEffect(() => {
    setIsOnScreen(false)
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) =>
      setIsOnScreen(entry.isIntersecting)
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])
  return isOnScreen
}
