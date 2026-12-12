import { useLayoutEffect, useRef, useState } from 'react'

// Wide Setup and Character Mechanics share the space beside the stat panel.
// On narrower screens both layouts already fit only one column.
const setupInset = 320 + 16 + 2 * 24 // stat panel, gap and page padding

function columns(width: number, minWidth: number, gap: number, max: number) {
  return Math.min(
    max,
    Math.max(1, Math.floor((width + gap) / (minWidth + gap)))
  )
}

export function useSetupColumns(
  minWidth: number,
  gap: number,
  max = Number.POSITIVE_INFINITY
) {
  const ref = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(() =>
    typeof window === 'undefined'
      ? 1
      : columns(window.innerWidth - setupInset, minWidth, gap, max)
  )
  useLayoutEffect(() => {
    const node = ref.current!
    const measure = () => {
      const width = node.clientWidth
      // A hidden Setup tab has zero width. Keep its columns in place.
      if (width) setCount(columns(width, minWidth, gap, max))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [minWidth, gap, max])
  return { ref, count }
}
