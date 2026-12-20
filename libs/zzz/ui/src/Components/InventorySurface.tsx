import {
  type ComponentType,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { enterDelay, TooltipSurface } from '../GameTooltip/GameTooltip'
import { InventoryStyles } from './InventoryStyles'

function trigger(target: EventTarget | null) {
  return target instanceof Element
    ? target.closest<HTMLButtonElement>('button[data-inventory-tooltip]')
    : null
}

// One timer and one floating surface per grid, including duplicate review.
// Only the open tooltip needs to subscribe to an individual item's details.
export function InventorySurface({
  tooltip: Content,
  children,
}: {
  tooltip: ComponentType<{ id: string }>
  children: ReactNode
}) {
  const id = useId()
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useLayoutEffect(() => {
    if (!anchor) return
    anchor.setAttribute('aria-describedby', id)
    return () => anchor.removeAttribute('aria-describedby')
  }, [anchor, id])
  useLayoutEffect(() => {
    // Virtualization can remove a hovered button without a pointerout.
    if (anchor && !anchor.isConnected) setAnchor(null)
  })

  function dismiss() {
    window.clearTimeout(timer.current)
    setAnchor(null)
  }
  function show(button: HTMLButtonElement) {
    window.clearTimeout(timer.current)
    if (button === anchor) return
    setAnchor(null)
    timer.current = window.setTimeout(() => {
      if (button.isConnected && !button.closest('[aria-hidden="true"]'))
        setAnchor(button)
    }, enterDelay)
  }
  return (
    <InventoryStyles
      onPointerOver={(event) => {
        const button = trigger(event.target)
        if (!button || button === trigger(event.relatedTarget)) return
        if (button.dataset['openOnClick'] && event.pointerType === 'touch')
          return
        show(button)
      }}
      onPointerOut={(event) => {
        const button = trigger(event.target)
        if (!button || button === trigger(event.relatedTarget)) return
        if (button.dataset['openOnClick'] && event.pointerType === 'touch')
          return
        window.clearTimeout(timer.current)
        if (button === anchor) timer.current = window.setTimeout(dismiss, 150)
      }}
      onFocus={(event) => {
        const button = trigger(event.target)
        if (button) show(button)
      }}
      onBlur={(event) => {
        if (trigger(event.target)) dismiss()
      }}
      onClick={(event) => {
        const button = trigger(event.target)
        if (!button) return
        const openOnClick = button.dataset['openOnClick']
        if (openOnClick) button.focus({ preventScroll: true })
        dismiss()
        if (anchor !== button && (openOnClick || event.detail === 0))
          setAnchor(button)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') dismiss()
      }}
    >
      {children}
      {anchor && (
        <TooltipSurface
          id={id}
          open
          placement="top"
          title={<Content id={anchor.dataset['inventoryTooltip']!} />}
          anchorEl={anchor}
          onClose={dismiss}
          onContentEnter={() => window.clearTimeout(timer.current)}
        >
          <span hidden />
        </TooltipSurface>
      )}
    </InventoryStyles>
  )
}
