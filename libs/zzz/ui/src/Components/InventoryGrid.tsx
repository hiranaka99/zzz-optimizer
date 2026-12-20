import { range } from '@genshin-optimizer/common/util'
import {
  type ComponentType,
  type ReactNode,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { COMMAND_BAR_BOTTOM } from './CommandBar'
import { InventorySurface } from './InventorySurface'

export { InventorySurface }

const gap = 8
const minWidth = 300
const overscan = 3

function commandBarInset(item: Element) {
  return Number.parseFloat(getComputedStyle(item).scrollMarginTop) || 0
}

// Keep the full scroll range, but only mount cards near the viewport.
export function InventoryGrid<Item extends { id: string }>({
  items,
  cardHeight,
  renderCard,
  tooltip,
  onCardFocus,
  target,
}: {
  items: readonly Item[]
  cardHeight: number
  tooltip: ComponentType<{ id: string }>
  renderCard: (item: Item, imagePriority?: 'high' | 'auto') => ReactNode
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
    () => (anchorId ? items.findIndex((item) => item.id === anchorId) : -1),
    [items, anchorId]
  )

  const viewport = useRef({ top: 0, height: 0 })
  const measure = useEffectEvent((sync = false) => {
    const { top } = grid.current!.getBoundingClientRect()
    viewport.current.top = top
    viewport.current.height = window.innerHeight
    const first = Math.max(0, Math.floor(-top / pitch) - overscan)
    const end = Math.ceil((window.innerHeight - top) / pitch) + overscan
    if (first === rows.first && end === rows.end) return
    if (sync) flushSync(() => setRows({ first, end }))
    else setRows({ first, end })
  })

  useLayoutEffect(() => {
    // Restore only after the new grid height is committed, so the browser
    // doesn't clamp the anchor to the old scroll range.
    if (restoreY.current !== null) {
      window.scrollTo(0, restoreY.current)
      restoreY.current = null
      measure()
    }
  }, [columns])

  const resize = useEffectEvent(() => {
    const node = grid.current!
    const { top: previousTop, height: previousHeight } = viewport.current
    const next = Math.max(
      1,
      Math.floor((node.clientWidth + gap) / (minWidth + gap))
    )
    const active = node.querySelector(':scope > li:focus-within')
    const inset = active ? commandBarInset(active) : 0
    const index = Number(active?.getAttribute('aria-posinset')) - 1
    const top = previousTop + Math.floor(index / columns) * pitch
    const nextTop =
      node.getBoundingClientRect().top + Math.floor(index / next) * pitch
    // The command bar's ResizeObserver may publish its new height after
    // the window resize, even when the column count has already settled.
    if (
      next !== columns ||
      previousHeight !== window.innerHeight ||
      (active && nextTop < inset)
    ) {
      // Check visibility before the resize. The toolbar may have wrapped
      // and pushed a previously visible card past the new viewport edge.
      if (active && top >= 0 && top < previousHeight) {
        const target = Math.max(
          inset,
          Math.min(top, window.innerHeight - pitch)
        )
        const y = window.scrollY + nextTop - target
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
  })

  useLayoutEffect(() => {
    const node = grid.current!
    resize()
    // Both the viewport and grid width can change during the same frame.
    let frame: number | undefined
    const scheduleResize = () => {
      if (frame !== undefined) return
      frame = requestAnimationFrame(() => {
        frame = undefined
        resize()
      })
    }
    const observer = new ResizeObserver(scheduleResize)
    observer.observe(node)
    // Commit the new window before paint. During sustained fast scrolling,
    // queuing another window while the previous controls mount can starve
    // the list of a completed render.
    const scroll = () => measure(true)
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('resize', scheduleResize, { passive: true })
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('resize', scheduleResize)
    }
  }, [pitch])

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
  const end = Math.min(rows.end * columns, items.length)
  const indices = range(first, end - 1)
  // Preserve the last focus target (including while the editor is open)
  // and its Tab / Shift+Tab neighbors if the user scrolls away.
  if (focused >= 0) {
    for (let i = focused - 1; i <= focused + 1; i++) {
      if (i >= 0 && i < items.length && (i < first || i >= end)) indices.push(i)
    }
    indices.sort((a, b) => a - b)
  }
  const rowCount = Math.ceil(items.length / columns)
  return (
    <InventorySurface tooltip={tooltip}>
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
          const item = items[index]
          const { id } = item
          return (
            <li
              key={id}
              ref={id === target?.id ? targetRow : undefined}
              onFocus={() => {
                setFocusedId(id)
                onCardFocus?.(id)
              }}
              aria-posinset={index + 1}
              aria-setsize={items.length}
              style={{
                scrollMarginTop: COMMAND_BAR_BOTTOM,
                gridRow: 1 + Math.floor(index / columns),
                gridColumn: 1 + (index % columns),
              }}
            >
              {renderCard(
                item,
                index === 0 ? 'high' : index < 2 * columns ? 'auto' : undefined
              )}
            </li>
          )
        })}
      </ul>
    </InventorySurface>
  )
}
