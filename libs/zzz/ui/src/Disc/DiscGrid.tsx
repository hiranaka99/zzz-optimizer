import { range } from '@genshin-optimizer/common/util'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { DISC_ROW_CARD_HEIGHT_PX, DiscRowCard } from './DiscRowCard'

const gap = 8
const minWidth = 300
const pitch = DISC_ROW_CARD_HEIGHT_PX + gap
const overscan = 3

// Keep the full scroll range, but only mount cards near the viewport.
export function DiscGrid({
  discIds,
  onEdit,
}: {
  discIds: string[]
  onEdit?: (id: string) => void
}) {
  const grid = useRef<HTMLUListElement>(null)
  const restoreY = useRef<number | null>(null)
  const [columns, setColumns] = useState(1)
  const [rows, setRows] = useState({ first: 0, end: 0 })
  const [focusedId, setFocusedId] = useState<string>()
  const focused = useMemo(
    () => (focusedId ? discIds.indexOf(focusedId) : -1),
    [discIds, focusedId]
  )

  useLayoutEffect(() => {
    const node = grid.current!
    // Apply the anchor after the new grid height is in the document. Otherwise
    // a narrower viewport can clamp the new position to the old scroll range.
    if (restoreY.current !== null) {
      window.scrollTo(0, restoreY.current)
      restoreY.current = null
    }
    const measure = () => {
      const { top } = node.getBoundingClientRect()
      const first = Math.max(0, Math.floor(-top / pitch) - overscan)
      const end = Math.ceil((window.innerHeight - top) / pitch) + overscan
      setRows((old) =>
        old.first === first && old.end === end ? old : { first, end }
      )
    }
    const resize = () => {
      const next = Math.max(
        1,
        Math.floor((node.clientWidth + gap) / (minWidth + gap))
      )
      if (next !== columns) {
        // Keep a visible keyboard target at its current height. If the user
        // has scrolled away from focus, anchor the first visible row instead.
        const active = node.querySelector(':scope > li:focus-within')
        const rect = active?.getBoundingClientRect()
        const anchor =
          active && rect && rect.top >= 0 && rect.bottom <= window.innerHeight
            ? Number(active.getAttribute('aria-posinset')) - 1
            : Math.floor(window.scrollY / pitch) * columns
        restoreY.current =
          window.scrollY +
          (Math.floor(anchor / next) - Math.floor(anchor / columns)) * pitch
        setColumns(next)
      }
      measure()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    // Commit the new window before paint. During sustained fast scrolling,
    // queuing another window while the previous controls mount can starve
    // the list of a completed render.
    const scroll = () => flushSync(measure)
    window.addEventListener('scroll', scroll)
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('resize', resize)
    }
  }, [columns])

  const first = rows.first * columns
  const end = Math.min(rows.end * columns, discIds.length)
  const indices = range(first, end - 1)
  // Preserve the last focus target (including while the editor is open)
  // and its Tab / Shift+Tab neighbors if the user scrolls away.
  if (focused >= 0) {
    for (let i = focused - 1; i <= focused + 1; i++) {
      if (i >= 0 && i < discIds.length && (i < first || i >= end))
        indices.push(i)
    }
    indices.sort((a, b) => a - b)
  }
  const rowCount = Math.ceil(discIds.length / columns)
  return (
    <ul
      ref={grid}
      style={{
        display: 'grid',
        listStyle: 'none',
        margin: 0,
        padding: 0,
        overflowAnchor: 'none',
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gridAutoRows: DISC_ROW_CARD_HEIGHT_PX,
        height: Math.max(0, rowCount * pitch - gap),
        gap,
      }}
    >
      {indices.map((index) => {
        const id = discIds[index]
        return (
          <li
            key={id}
            onFocus={() => setFocusedId(id)}
            aria-posinset={index + 1}
            aria-setsize={discIds.length}
            style={{
              gridRow: 1 + Math.floor(index / columns),
              gridColumn: 1 + (index % columns),
            }}
          >
            <DiscRowCard key={id} discId={id} onEdit={onEdit} />
          </li>
        )
      })}
    </ul>
  )
}
