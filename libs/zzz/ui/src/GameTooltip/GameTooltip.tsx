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
import { Suspense, useCallback, useRef, useState } from 'react'

const StyledTooltip = styled(({ className, ...props }: TooltipProps) => (
  <Tooltip {...props} arrow classes={{ popper: className }} />
))(({ theme }) => ({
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
    borderRadius: 10,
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
}: {
  title: ReactNode
  children: ReactNode
  placement?: TooltipProps['placement']
  /** Styles for the element that wraps `children` and anchors the tooltip */
  sx?: SxProps<Theme>
}) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLDivElement>(null)
  // After a click, stay closed until the pointer leaves: the hover delay that
  // started before the click would otherwise reopen it over the menu/modal
  const suppressed = useRef(false)
  const onOpen = useCallback((event: SyntheticEvent) => {
    if (suppressed.current) return
    // Portaled children (a dropdown's menu) bubble React events up to the
    // anchor; only the anchor's own DOM should open the tooltip
    if (anchorRef.current?.contains(event.target as Node)) setOpen(true)
  }, [])
  const onClose = useCallback(() => setOpen(false), [])
  const onClick = useCallback(() => {
    suppressed.current = true
    setOpen(false)
  }, [])
  const onPointerLeave = useCallback(() => {
    suppressed.current = false
  }, [])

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
      open={open}
      onOpen={onOpen}
      onClose={onClose}
      enterDelay={350}
      enterNextDelay={150}
      placement={placement}
      slotProps={{ popper: { popperRef: setPopper } }}
      title={
        <Box ref={contentRef} sx={scrollSx}>
          <Suspense fallback={<GameTooltipFallback />}>{title}</Suspense>
        </Box>
      }
    >
      <Box
        ref={anchorRef}
        onClickCapture={onClick}
        onPointerLeave={onPointerLeave}
        sx={sx}
      >
        {children}
      </Box>
    </StyledTooltip>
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
