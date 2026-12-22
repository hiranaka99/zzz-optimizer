import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CloseIcon from '@mui/icons-material/Close'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import { Alert, Box, Button, IconButton, Tooltip } from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import { useEffect, useEffectEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { OptimizeTab } from './optimizeSections'
import { useSearchSession, useSearchState } from './searchSession'

/** Starts or cancels the search from either tab. */
export function SearchButton({
  tab,
  onStart,
}: {
  tab: OptimizeTab
  onStart: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const session = useSearchSession()
  const status = useSearchState((state) => state.status)
  const ready = useSearchState((state) => state.ready)
  const running = status === 'running'
  // On Setup, starting opens the other tab, which lists what is missing.
  const disabled = !running && tab === 'optimize' && ready === false

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.key !== 'Enter' ||
      !(event.ctrlKey || event.metaKey) ||
      event.isComposing ||
      event.repeat ||
      document.querySelector('.MuiModal-root:not([aria-hidden="true"])')
    )
      return
    event.preventDefault()
    event.stopPropagation()
    if (running || disabled) return
    // Number fields save on blur. Search with the value that is on screen.
    const focused = document.activeElement
    if (focused instanceof HTMLInputElement) {
      focused.blur()
      focused.focus({ preventScroll: true })
    }
    onStart()
  })
  useEffect(() => {
    // Capture it before a focused button treats Enter as a click.
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  const button = (
    <Button
      aria-keyshortcuts="Control+Enter Meta+Enter"
      color={running ? 'error' : 'primary'}
      disabled={disabled}
      onClick={running ? session.cancel : onStart}
      startIcon={running ? <CloseIcon /> : <TrendingUpIcon />}
      sx={{
        minHeight: { xs: 44, sm: 36 },
        minWidth: { sm: 128 },
        flexShrink: 0,
        fontWeight: 'bold',
      }}
    >
      {t(running ? 'cancel' : status === 'failed' ? 'retry' : 'opt')}
    </Button>
  )
  // Keep the wrapper in every state, or the button remounts and loses focus. An
  // empty title stands for no tooltip, as a disabled button sends it no events.
  return (
    <Tooltip describeChild title={running || disabled ? '' : t('optShortcut')}>
      {button}
    </Tooltip>
  )
}

/** Names the results tab, with the progress of a search behind it. */
export function ResultsTabLabel({ hidden }: { hidden: boolean }) {
  const { t } = useTranslation('page_optimize')
  const running = useSearchState((state) => state.status === 'running')
  const percent = useSearchState((state) => state.percent)
  const found = useSearchState((state) => state.found)
  const done = hidden && !running && found !== undefined
  return (
    <Box
      component="span"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
    >
      {t('optTab')}
      {running && (
        <Box component="strong" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {percent === undefined ? '…' : `${percent}%`}
        </Box>
      )}
      {done && (
        <CheckCircleIcon
          color="success"
          sx={{ fontSize: '1.1em' }}
          titleAccess={t('buildsFound', { count: found })}
        />
      )}
    </Box>
  )
}

/** Announces the end of a search that ran behind the Setup tab. */
export function SearchFinished({ hidden }: { hidden: boolean }) {
  const { t } = useTranslation('page_optimize')
  const found = useSearchState((state) => state.found)
  return (
    <span role="status" style={visuallyHidden}>
      {hidden && found !== undefined && t('buildsFound', { count: found })}
    </span>
  )
}

/** Says why a running search ended. The edit can come from either tab. */
export function SearchStopped({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation(['page_optimize', 'ui'])
  const session = useSearchSession()
  const reason = useSearchState((state) => state.stopped)
  if (!reason) return null
  return (
    <Alert
      severity="warning"
      sx={{ py: 0, alignItems: 'center' }}
      action={
        <>
          <Button
            color="inherit"
            variant="outlined"
            size="small"
            onClick={onStart}
            sx={{ minHeight: { xs: 44, sm: 32 } }}
          >
            {t('restartSearch')}
          </Button>
          <IconButton
            color="inherit"
            aria-label={t('ui:close')}
            onClick={() => session.set({ stopped: undefined })}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </>
      }
    >
      {t(`searchStopped.${reason}`)}
    </Alert>
  )
}
