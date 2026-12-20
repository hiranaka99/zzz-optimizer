import { useDeferredValue, useRef, useState } from 'react'
import { useWindowMeasurement } from './useWindowMeasurement'

/**
 * NOTE: the values of `width` & `height` starts at 0, since ref takes a rendering cycle to attach.
 * @param deferred - When true, returns deferred values that update less frequently to improve performance
 * @returns
 */
export function useRefSize(deferred = false) {
  const ref = useRef<HTMLElement>(undefined)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const deferredWidth = useDeferredValue(width)
  const deferredHeight = useDeferredValue(height)
  useWindowMeasurement('resize', () => {
    setWidth(ref.current?.clientWidth ?? 0)
    setHeight(ref.current?.clientHeight ?? 0)
  })
  if (deferred) return { width: deferredWidth, height: deferredHeight, ref }
  return { width, height, ref }
}
