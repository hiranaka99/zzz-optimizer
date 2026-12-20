import { useEffect, useEffectEvent } from 'react'

/** Measure on mount, then at most once per animation frame. */
export function useWindowMeasurement(
  event: 'resize' | 'scroll',
  read: () => void
) {
  const measure = useEffectEvent(read)
  useEffect(() => {
    let frame: number | undefined
    const schedule = () => {
      if (frame !== undefined) return
      frame = requestAnimationFrame(() => {
        frame = undefined
        measure()
      })
    }
    measure()
    window.addEventListener(event, schedule, { passive: true })
    return () => {
      window.removeEventListener(event, schedule)
      if (frame !== undefined) cancelAnimationFrame(frame)
    }
  }, [event])
}
