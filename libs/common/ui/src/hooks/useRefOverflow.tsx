import { useRef, useState } from 'react'
import { useWindowMeasurement } from './useWindowMeasurement'

export function useRefOverflow() {
  const ref = useRef<HTMLElement>(undefined)

  const [isOverflowX, setIsOverflowX] = useState(false)
  const [isOverflowY, setIsOverflowY] = useState(false)

  useWindowMeasurement('resize', () => {
    const ele = ref.current
    setIsOverflowX(ele ? isOverflowedX(ele) : false)
    setIsOverflowY(ele ? isOverflowedY(ele) : false)
  })
  return { isOverflowX, isOverflowY, ref }
}
function isOverflowedX(ref: HTMLElement) {
  return ref.scrollWidth > ref.clientWidth
}

function isOverflowedY(ref: HTMLElement) {
  return ref.scrollHeight > ref.clientHeight
}
