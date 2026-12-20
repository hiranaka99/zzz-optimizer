import type { SxProps, Theme, TooltipProps } from '@mui/material'
import {
  Box,
  Divider,
  Skeleton,
  styled,
  Tooltip,
  Typography,
  tooltipClasses,
} from '@mui/material'
import type { ReactNode, SyntheticEvent } from 'react'
import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

export const enterDelay = 350
let lastDismissed = 0

const StyledTooltip = styled(({ className, ...props }: TooltipProps) => (
  <Tooltip {...props} arrow classes={{ popper: className }} />
))(({ theme }) => ({
  // A modal can open while the pointer is over a portaled tooltip. MUI
  // hides the old portal from assistive technology. Hide it visually too.
  '&[aria-hidden="true"]': { display: 'none' },
  [`& .${tooltipClasses.arrow}`]: {
    color: theme.palette.common.black,
    '&::before': {
      border: '1px solid rgba(255, 255, 255, 0.12)',
    },
  },
  [`& .${tooltipClasses.tooltip}`]: {
    backgroundColor: theme.palette.common.black,
    color: theme.palette.common.white,
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: 12,
    boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55)',
    // Scrolling lives on the inner box: overflow here would clip the arrow
    padding: 0,
    maxWidth: 400,
    fontSize: '0.875rem',
    lineHeight: 1.55,
    fontWeight: 400,
  },
}))

const scrollSx = {
  px: 1.75,
  py: 1.5,
  maxHeight: 'min(70vh, 640px)',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  borderRadius: 'inherit',
  scrollbarWidth: 'thin',
  scrollbarColor: 'rgba(255, 255, 255, 0.25) transparent',
} as const

export type TooltipWrapperProps = {
  children: ReactNode
  placement?: TooltipProps['placement']
  sx?: SxProps<Theme>
}

// One timer per tooltip surface. A virtualized grid can remove its trigger
// without a pointerout, and a pending trigger may disappear before it opens.
export function useTooltipAnchor<T extends HTMLElement>() {
  const [anchor, setAnchor] = useState<T | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const cancel = useCallback(() => window.clearTimeout(timer.current), [])
  useEffect(() => cancel, [cancel])
  useLayoutEffect(() => {
    if (anchor && !anchor.isConnected) setAnchor(null)
  })
  function schedule(callback: () => void, delay: number) {
    cancel()
    timer.current = window.setTimeout(callback, delay)
  }
  function show(target: T, delay: number) {
    if (anchor === target) return cancel()
    schedule(() => {
      if (target.isConnected && !target.closest('[aria-hidden="true"]'))
        setAnchor(target)
    }, delay)
  }
  function dismiss() {
    cancel()
    setAnchor(null)
  }
  return { anchor, setAnchor, show, dismiss, cancel, schedule }
}

/**
 * Hover tooltip for in-game text (Mindscapes, skills, W-Engines, Disc sets).
 * It waits a beat before opening so sweeping the pointer across a row of
 * icons doesn't flash every tooltip, and it closes on click, so it never
 * covers the menu or modal the click opens.
 */
export function GameTooltip({
  title,
  children,
  placement = 'top',
  sx,
  targetSelector,
}: TooltipWrapperProps &
  (
    | { title: ReactNode; targetSelector?: undefined }
    | { title: (target: HTMLElement) => ReactNode; targetSelector: string }
  )) {
  const id = useId()
  const {
    anchor,
    show: scheduleOpen,
    dismiss: close,
    cancel,
    schedule,
  } = useTooltipAnchor<HTMLElement>()
  const suppressed = useRef<HTMLElement | null>(null)
  // Filtering can remove a trigger without sending a pointerout.
  const targets = targetSelector ? children : null
  useEffect(() => cancel, [targets, anchor, cancel])

  // A catalog can share this timer and surface across all of its buttons.
  function trigger(event: SyntheticEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement
    if (!event.currentTarget.contains(target)) return null
    return targetSelector
      ? target.closest<HTMLElement>(targetSelector)
      : event.currentTarget
  }
  function show(target: HTMLElement | null, touch = false) {
    if (!target || suppressed.current === target) return
    const delay = Date.now() - lastDismissed < 800 ? 150 : enterDelay
    scheduleOpen(target, touch ? 700 + delay : delay)
  }
  function dismiss() {
    if (anchor) lastDismissed = Date.now()
    close()
  }
  return (
    <Box
      sx={sx}
      aria-labelledby={!targetSelector && anchor ? id : undefined}
      onPointerOver={(event) => {
        const target = trigger(event)
        if (
          event.relatedTarget instanceof Node &&
          target?.contains(event.relatedTarget)
        )
          return
        show(target, event.pointerType === 'touch')
      }}
      onPointerOut={(event) => {
        const target = trigger(event)
        if (
          !target ||
          (event.relatedTarget instanceof Node &&
            target.contains(event.relatedTarget))
        )
          return
        suppressed.current = null
        if (anchor)
          schedule(dismiss, event.pointerType === 'touch' ? 1500 : 150)
        else cancel()
      }}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) show(trigger(event))
      }}
      onBlur={dismiss}
      onKeyDown={(event) => {
        // A surrounding modal can swallow Escape before MUI's document listener.
        if (event.key === 'Escape') dismiss()
      }}
      onClickCapture={(event) => {
        suppressed.current = trigger(event)
        dismiss()
      }}
    >
      {children}
      {anchor && (
        <TooltipSurface
          id={id}
          open
          anchorEl={anchor}
          placement={placement}
          title={typeof title === 'function' ? title(anchor) : title}
          onClose={dismiss}
          onContentEnter={cancel}
        >
          <span hidden />
        </TooltipSurface>
      )}
    </Box>
  )
}

export function TooltipSurface({
  title,
  anchorEl,
  onContentEnter,
  ...props
}: TooltipProps & { anchorEl?: HTMLElement; onContentEnter?: () => void }) {
  // The game text loads after the tooltip has been placed around its
  // skeleton; re-place it as it grows so it can still flip away from an edge
  const popper = useRef<{ update: () => unknown } | null>(null)
  const setPopper = useCallback(
    (instance: { update: () => unknown } | null) => {
      popper.current = instance
    },
    []
  )
  const contentRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const observer = new ResizeObserver(() => popper.current?.update())
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <StyledTooltip
      {...props}
      slotProps={{
        popper: {
          ...(anchorEl && { anchorEl }),
          popperRef: setPopper,
          onPointerEnter: onContentEnter,
        },
      }}
      title={
        <Box ref={contentRef} sx={scrollSx}>
          <Suspense fallback={<GameTooltipFallback />}>{title}</Suspense>
        </Box>
      }
    />
  )
}

function GameTooltipFallback() {
  return (
    <Box sx={{ width: 280 }}>
      <Skeleton width="60%" height={28} />
      <Skeleton width="100%" />
      <Skeleton width="85%" />
    </Box>
  )
}

/** Title row: icon, name, and an optional level/rank marker on the right */
export function GameTooltipHeader({
  icon,
  title,
  meta,
}: {
  icon?: string
  title: ReactNode
  meta?: ReactNode
}) {
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        {icon && (
          <Box
            component="img"
            loading="lazy"
            decoding="async"
            src={icon}
            alt=""
            sx={{ width: 32, height: 32, flexShrink: 0, objectFit: 'contain' }}
          />
        )}
        <Typography
          component="div"
          sx={{
            flexGrow: 1,
            fontSize: '1rem',
            fontWeight: 700,
            lineHeight: 1.3,
            textWrap: 'balance',
          }}
        >
          {title}
        </Typography>
        {meta && (
          <Typography
            component="div"
            sx={(theme) => ({
              flexShrink: 0,
              fontSize: '0.75rem',
              fontWeight: 700,
              lineHeight: 1,
              px: 0.75,
              py: 0.5,
              borderRadius: 1,
              color: theme.palette.mindscapeActive.main,
              border: `1px solid ${theme.palette.mindscapeActive.main}`,
              fontVariantNumeric: 'tabular-nums',
            })}
          >
            {meta}
          </Typography>
        )}
      </Box>
      <Divider
        sx={{ mt: 1.25, mb: 1, borderColor: 'rgba(255,255,255,0.14)' }}
      />
    </>
  )
}

const bodySx = {
  // Generated game text renders each line as a Typography paragraph
  '& .MuiTypography-root': {
    fontSize: 'inherit',
    lineHeight: 'inherit',
  },
  '& .MuiTypography-gutterBottom': { mb: 0.75 },
  '& > :last-child, & .MuiTypography-gutterBottom:last-child': { mb: 0 },
} as const

const sectionClass = 'zzz-game-tooltip-section'

/** A block of game text, optionally under its own heading */
export function GameTooltipSection({
  heading,
  children,
  inactive = false,
}: {
  heading?: ReactNode
  children: ReactNode
  /** Greys out a bonus that isn't in effect, as the game does */
  inactive?: boolean
}) {
  return (
    <Box
      className={sectionClass}
      sx={{
        opacity: inactive ? 0.45 : 1,
        [`.${sectionClass} + &`]: { mt: 2 },
      }}
    >
      {heading && (
        <Typography
          component="div"
          sx={{
            fontSize: '0.875rem',
            fontWeight: 700,
            lineHeight: 1.35,
            mb: 0.5,
          }}
        >
          {heading}
        </Typography>
      )}
      <Box sx={bodySx}>{children}</Box>
    </Box>
  )
}

/** Lore line under the effect text */
export function GameTooltipFlavor({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        ...bodySx,
        mt: 1.5,
        pt: 1,
        borderTop: '1px solid rgba(255,255,255,0.14)',
        color: 'rgba(255,255,255,0.62)',
        fontStyle: 'italic',
        fontSize: '0.8125rem',
      }}
    >
      {children}
    </Box>
  )
}
