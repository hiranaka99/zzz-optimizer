import { range } from '@genshin-optimizer/common/util'
import {
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { COMMAND_BAR_BOTTOM } from './CommandBar'

const gap = 8
const minWidth = 300
const overscan = 3

function commandBarInset(item: Element) {
  return Number.parseFloat(getComputedStyle(item).scrollMarginTop) || 0
}

// Keep the full scroll range, but only mount cards near the viewport.
export function InventoryGrid({
  ids,
  cardHeight,
  renderCard,
  onCardFocus,
  target,
}: {
  ids: readonly string[]
  cardHeight: number
  renderCard: (id: string) => ReactNode
  onCardFocus?: (id: string) => void
  target?: {
    id: string
    reveal: boolean
    onVisible: () => void
  }
}) {
  const pitch = cardHeight + gap
  const grid = useRef<HTMLUListElement>(null)
  const restoreY = useRef<number | null>(null)
  const [columns, setColumns] = useState(1)
  const [rows, setRows] = useState({ first: 0, end: 0 })
  const [focusedId, setFocusedId] = useState<string>()
  const targetRow = useRef<HTMLLIElement>(null)
  const anchorId = target?.reveal ? target.id : focusedId
  const focused = useMemo(
    () => (anchorId ? ids.indexOf(anchorId) : -1),
    [ids, anchorId]
  )

  useLayoutEffect(() => {
    const node = grid.current!
    // Apply the anchor after the new grid height is in the document. Otherwise
    // a narrower viewport can clamp the new position to the old scroll range.
    if (restoreY.current !== null) {
      window.scrollTo(0, restoreY.current)
      restoreY.current = null
    }
    let firstRow = -1
    let endRow = -1
    let previousTop = node.getBoundingClientRect().top
    let previousHeight = window.innerHeight
    const measure = (sync = false) => {
      const { top } = node.getBoundingClientRect()
      previousTop = top
      previousHeight = window.innerHeight
      const first = Math.max(0, Math.floor(-top / pitch) - overscan)
      const end = Math.ceil((window.innerHeight - top) / pitch) + overscan
      if (first === firstRow && end === endRow) return
      firstRow = first
      endRow = end
      if (sync) flushSync(() => setRows({ first, end }))
      else setRows({ first, end })
    }
    const resize = () => {
      const next = Math.max(
        1,
        Math.floor((node.clientWidth + gap) / (minWidth + gap))
      )
      const active = node.querySelector(':scope > li:focus-within')
      const inset = active ? commandBarInset(active) : 0
      const index = Number(active?.getAttribute('aria-posinset')) - 1
      const top = previousTop + Math.floor(index / columns) * pitch
      // The command bar's ResizeObserver may publish its new height after
      // the window resize, even when the column count has already settled.
      if (
        next !== columns ||
        previousHeight !== window.innerHeight ||
        (active && top < inset)
      ) {
        // Check visibility before the resize. The toolbar may have wrapped
        // and pushed a previously visible card past the new viewport edge.
        if (active && top >= 0 && top < previousHeight) {
          const target = Math.max(
            inset,
            Math.min(top, window.innerHeight - pitch)
          )
          const y =
            window.scrollY +
            node.getBoundingClientRect().top +
            Math.floor(index / next) * pitch -
            target
          if (next === columns) window.scrollTo(0, y)
          else restoreY.current = y
        } else if (next !== columns) {
          // If the user scrolled away from focus, anchor the first visible row.
          const row = Math.floor(window.scrollY / pitch)
          restoreY.current =
            window.scrollY + (Math.floor((row * columns) / next) - row) * pitch
        }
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
    const scroll = () => measure(true)
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('resize', resize)
    }
  }, [columns, pitch])

  // Wait for filtered results and the final column count before scrolling.
  useLayoutEffect(() => {
    const item = targetRow.current
    if (!target || !item || restoreY.current !== null) return
    if (target.reveal) {
      item.tabIndex = -1
      item.focus({ preventScroll: true })
      item.scrollIntoView?.({ block: 'center' })
    } else {
      // Overscan mounts rows outside the visible part of the window.
      const { top, bottom } = item.getBoundingClientRect()
      const inset = commandBarInset(item)
      if (top < inset || bottom > window.innerHeight) return
    }
    target.onVisible()
  }, [columns, rows, target])

  const first = rows.first * columns
  const end = Math.min(rows.end * columns, ids.length)
  const indices = range(first, end - 1)
  // Preserve the last focus target (including while the editor is open)
  // and its Tab / Shift+Tab neighbors if the user scrolls away.
  if (focused >= 0) {
    for (let i = focused - 1; i <= focused + 1; i++) {
      if (i >= 0 && i < ids.length && (i < first || i >= end)) indices.push(i)
    }
    indices.sort((a, b) => a - b)
  }
  const rowCount = Math.ceil(ids.length / columns)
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
        gridAutoRows: cardHeight,
        height: Math.max(0, rowCount * pitch - gap),
        gap,
      }}
    >
      {indices.map((index) => {
        const id = ids[index]
        return (
          <li
            key={id}
            ref={id === target?.id ? targetRow : undefined}
            onFocus={() => {
              setFocusedId(id)
              onCardFocus?.(id)
            }}
            aria-posinset={index + 1}
            aria-setsize={ids.length}
            style={{
              scrollMarginTop: COMMAND_BAR_BOTTOM,
              gridRow: 1 + Math.floor(index / columns),
              gridColumn: 1 + (index % columns),
            }}
          >
            {renderCard(id)}
          </li>
        )
      })}
    </ul>
  )
}
