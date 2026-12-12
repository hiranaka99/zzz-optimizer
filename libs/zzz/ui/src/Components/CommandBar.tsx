import CloseIcon from '@mui/icons-material/Close'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ReplayIcon from '@mui/icons-material/Replay'
import SearchIcon from '@mui/icons-material/Search'
import TuneIcon from '@mui/icons-material/Tune'
import type { SxProps, Theme } from '@mui/material'
import {
  Badge,
  Box,
  Button,
  Chip,
  Drawer,
  IconButton,
  InputAdornment,
  Popover,
  TextField,
  Typography,
} from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import type { ReactNode, Ref } from 'react'
import { useCallback, useId, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'

/** Height of the app header, published by the header as a CSS variable. */
export const HEADER_HEIGHT_VAR = 'var(--zo-header-h, 0px)'

/** Where content starts below the app header and the page command bar. */
export const COMMAND_BAR_BOTTOM =
  'calc(var(--zo-header-h, 0px) + var(--zo-commandbar-h, 0px))'

/** Publishes the command bar height as --zo-commandbar-h while mounted. */
function useCommandBarHeightVar() {
  return useCallback((node: HTMLElement | null) => {
    if (!node) return
    const root = document.documentElement
    const update = () =>
      root.style.setProperty('--zo-commandbar-h', `${node.offsetHeight}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--zo-commandbar-h')
    }
  }, [])
}

/**
 * A single sticky toolbar that sits directly under the app header.
 * Holds a page's filters, counts and actions so the content below gets the
 * rest of the window. `chips` renders on a second line, only when provided.
 */
export function CommandBar({
  children,
  chips,
  sx,
}: {
  children: ReactNode
  chips?: ReactNode
  sx?: SxProps<Theme>
}) {
  const ref = useCommandBarHeightVar()
  return (
    <Box
      ref={ref}
      sx={[
        (theme) => ({
          position: 'sticky',
          top: HEADER_HEIGHT_VAR,
          zIndex: theme.zIndex.appBar - 1,
          bgcolor: 'rgba(12, 15, 26, 0.96)',
          borderBottom: `1px solid ${theme.palette.contentLight.main}`,
          mx: { xs: -0.5, sm: -1 },
          px: { xs: 0.5, sm: 1 },
          py: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        {children}
      </Box>
      {chips}
    </Box>
  )
}

/** Pushes the following command bar items to the right edge. */
export function CommandBarSpacer() {
  return <Box sx={{ flexGrow: 1 }} />
}

/** Small search field sized for the command bar. */
export function CommandBarSearch({
  value,
  onChange,
  label,
  inputRef,
  endAdornment,
  width = 200,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  inputRef?: Ref<HTMLInputElement>
  endAdornment?: ReactNode
  width?: number
}) {
  return (
    <TextField
      size="small"
      inputRef={inputRef}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={label}
      sx={{ width, '& .MuiInputBase-root': { height: 32 } }}
      slotProps={{
        htmlInput: { 'aria-label': label },
        input: {
          endAdornment,
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" />
            </InputAdornment>
          ),
        },
      }}
    />
  )
}

/** Muted "N of M" count, shown in the command bar. */
export function CommandBarCount({
  count,
  total,
  label,
  compact = false,
}: {
  count: number
  total: number
  /** Supply a localized subject to announce changes to the result count. */
  label?: string
  /** Keep the subject in the live announcement when only the numbers fit. */
  compact?: boolean
}) {
  const { t } = useTranslation('ui')
  const subject = label && ` ${label}`
  return (
    <Typography
      component="span"
      variant="body2"
      role={label ? 'status' : undefined}
      aria-atomic={label ? true : undefined}
      sx={{
        color: 'text.secondary',
        fontVariantNumeric: 'tabular-nums',
        display: label ? 'inline-block' : undefined,
        whiteSpace: label && !compact ? 'normal' : 'nowrap',
      }}
    >
      {count === total ? (
        <strong>{count}</strong>
      ) : (
        <Trans t={t} i18nKey="countOf" count={count} values={{ total }} />
      )}
      {compact ? <span style={visuallyHidden}>{subject}</span> : subject}
    </Typography>
  )
}

/**
 * An outlined pill button that opens a popover holding one filter control.
 * `activeCount` shows how many values the filter currently has selected.
 */
export function FilterPopoverButton({
  label,
  activeCount = 0,
  width = 380,
  children,
}: {
  label: ReactNode
  activeCount?: number
  width?: number
  children: ReactNode
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color={activeCount ? 'primary' : 'secondary'}
        onClick={(e) => setAnchor(e.currentTarget)}
        endIcon={<ExpandMoreIcon />}
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        sx={{
          borderRadius: 999,
          whiteSpace: 'nowrap',
          bgcolor: activeCount ? 'rgba(30, 120, 200, 0.12)' : undefined,
        }}
      >
        {label}
        {!!activeCount && <CountBadge count={activeCount} />}
      </Button>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.5,
              p: 1.5,
              width,
              maxWidth: 'calc(100vw - 16px)',
              bgcolor: 'contentNormal.main',
              backgroundImage: 'none',
            },
          },
        }}
      >
        {children}
      </Popover>
    </>
  )
}

function CountBadge({ count }: { count: number }) {
  return (
    <Box
      component="span"
      sx={{
        ml: 0.75,
        px: 0.75,
        minWidth: 20,
        height: 18,
        borderRadius: 999,
        bgcolor: 'primary.main',
        color: 'primary.contrastText',
        fontSize: 11,
        fontVariantNumeric: 'tabular-nums',
        fontWeight: 600,
        lineHeight: '18px',
        textAlign: 'center',
      }}
    >
      {count}
    </Box>
  )
}

/**
 * "More filters" button plus the right-side drawer it opens.
 * The drawer holds the page's complete filter panel.
 */
export function FilterDrawerButton({
  activeCount = 0,
  buttonSx,
  title,
  count,
  onReset,
  resetLabel,
  children,
}: {
  activeCount?: number
  buttonSx?: SxProps<Theme>
  title?: ReactNode
  count?: ReactNode
  onReset?: () => void
  resetLabel?: string
  children: ReactNode
}) {
  const { t } = useTranslation('ui')
  const [open, setOpen] = useState(false)
  const titleId = useId()
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color={activeCount ? 'primary' : 'secondary'}
        onClick={(event) => {
          // Give the drawer a return target even when tapping didn't focus it.
          event.currentTarget.focus({ preventScroll: true })
          setOpen(true)
        }}
        startIcon={
          <Badge
            color="primary"
            variant="dot"
            invisible={!activeCount}
            overlap="circular"
          >
            <TuneIcon />
          </Badge>
        }
        sx={[
          {
            borderRadius: 999,
            whiteSpace: 'nowrap',
            bgcolor: activeCount ? 'rgba(30, 120, 200, 0.12)' : undefined,
          },
          ...(Array.isArray(buttonSx) ? buttonSx : [buttonSx]),
        ]}
      >
        {t('moreFilters')}
        {!!activeCount && <CountBadge count={activeCount} />}
      </Button>
      <Drawer
        anchor="right"
        open={open}
        onClose={() => setOpen(false)}
        slotProps={{
          paper: {
            'aria-labelledby': titleId,
            sx: {
              width: 480,
              maxWidth: '100vw',
              bgcolor: 'contentNormal.main',
              backgroundImage: 'none',
            },
          },
        }}
      >
        <Box
          sx={(theme) => ({
            position: 'sticky',
            top: 0,
            zIndex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            px: 2,
            py: 1,
            bgcolor: 'contentNormal.main',
            borderBottom: `1px solid ${theme.palette.contentLight.main}`,
          })}
        >
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            <span id={titleId}>{title ?? t('filters')}</span> {count}
          </Typography>
          {onReset && (
            <Button
              size="small"
              color="error"
              startIcon={<ReplayIcon />}
              onClick={onReset}
              sx={{ minHeight: { xs: 44, md: 32 } }}
            >
              {resetLabel ?? t('reset')}
            </Button>
          )}
          <IconButton
            onClick={() => setOpen(false)}
            aria-label={t('close')}
            sx={{ width: 44, height: 44 }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
        <Box sx={{ p: 2 }}>{children}</Box>
      </Drawer>
    </>
  )
}

export function ClearAllButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation('ui')
  return (
    <Button
      variant="text"
      color="secondary"
      size="small"
      sx={{ color: 'text.secondary', minHeight: { xs: 44, md: 32 } }}
      onClick={onClick}
    >
      {t('clearAll')}
    </Button>
  )
}

export type ActiveFilterChip = {
  key: string
  label: ReactNode
  removeLabel?: string
  onDelete: () => void
}

/** One line of removable chips naming the filters that are on. */
export function ActiveFilterChips({
  chips,
  onClearAll,
}: {
  chips: ActiveFilterChip[]
  onClearAll?: () => void
}) {
  const { t } = useTranslation('ui')
  if (!chips.length) return null
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 0.75,
      }}
    >
      <Typography variant="body2" sx={{ color: 'text.secondary', mr: 0.25 }}>
        {t('filtering')}
      </Typography>
      {chips.map(({ key, label, removeLabel, onDelete }) => (
        <Chip
          key={key}
          size="small"
          label={label}
          aria-label={removeLabel}
          onClick={removeLabel ? onDelete : undefined}
          onDelete={onDelete}
          sx={{ bgcolor: 'rgba(50, 69, 153, 0.45)' }}
        />
      ))}
      {onClearAll && <ClearAllButton onClick={onClearAll} />}
    </Box>
  )
}
