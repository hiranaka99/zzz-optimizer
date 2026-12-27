import { useEffect, useState } from 'react'
import { usePrev } from './usePrev'

/** Show one more batch whenever the end of the visible list enters the viewport. */
export function useInfScroll(increment: number, max: number) {
  const [numShow, setNumShow] = useState(increment)
  const maxChanged = usePrev(max) !== max
  const incrementChanged = usePrev(increment) !== increment
  if (maxChanged || incrementChanged) setNumShow(increment)
  const [triggerElement, setTriggerElement] = useState<HTMLElement | null>(null)

  // Observe the trigger anew after every batch: the observer's first report
  // comes after the batch has been laid out, so a trigger that the batch pushed
  // off screen stops loading. Trusting a visibility flag from before the batch
  // rendered loads every item at once when a batch is shorter than the viewport.
  useEffect(() => {
    if (!triggerElement || numShow >= max) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      setNumShow((num) => Math.min(num + increment, max))
    })
    observer.observe(triggerElement)
    return () => observer.disconnect()
  }, [triggerElement, numShow, max, increment])

  return { numShow, setTriggerElement }
}
