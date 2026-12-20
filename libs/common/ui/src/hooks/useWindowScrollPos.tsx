import { useState } from 'react'
import { useWindowMeasurement } from './useWindowMeasurement'

export function useWindowScrollPos() {
  const [scrollPosition, setPosition] = useState({ scrollX: 0, scrollY: 0 })

  useWindowMeasurement('scroll', () => {
    setPosition({ scrollX: window.scrollX, scrollY: window.scrollY })
  })

  return scrollPosition
}
