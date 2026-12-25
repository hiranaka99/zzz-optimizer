import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CloseIcon from '@mui/icons-material/Close'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import { Alert, Box, Button, IconButton, Tooltip } from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import {
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { focusSearchControls, type OptimizeTab } from './optimizeSections'
import type { SearchSnapshot } from './search'
import { TargetChoiceContext } from './targetChoice'
import { useSearch, useSearchState } from './useSearch'

/** Starts or cancels the search from either tab. */
export function SearchButton({
  tab,
  onStart,
}: {
  tab: OptimizeTab
  onStart: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const search = useSearch()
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
    // Number fields save on blur. Search with the value that is on screen, so
    // render it first. Otherwise it would count as an edit and stop the search.
    const focused = document.activeElement
    if (focused instanceof HTMLInputElement) {
      flushSync(() => focused.blur())
      focused.focus({ preventScroll: true })
    }
    onStart()
  })
  useEffect(() => {
    // Capture it before a focused button treats Enter as a click.
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  // Starting without everything it needs disables the button. The panel next to
  // it says what is missing.
  const buttonRef = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (disabled && document.activeElement === buttonRef.current)
      focusSearchControls()
  }, [disabled])

  const button = (
    <Button
      ref={buttonRef}
      aria-keyshortcuts="Control+Enter Meta+Enter"
      color={running ? 'error' : 'primary'}
      disabled={disabled}
      onClick={running ? search.cancel : onStart}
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

function progressPercent({ progress }: SearchSnapshot) {
  // Rounding down keeps 100% for a finished search. The total comes later.
  if (!progress?.total) return undefined
  const { computed, skipped, total } = progress
  return Math.floor(((computed + skipped) / total) * 100)
}

type ResultsNews = {
  /** Whether the results are behind the Setup tab. */
  hidden: boolean
  /** Results from before the player last changed tabs, which are no news. */
  seen: SearchSnapshot['results']
}

const useNewResultCount = ({ hidden, seen }: ResultsNews) =>
  useSearchState(({ results }) =>
    hidden && results !== seen ? results?.count : undefined
  )

/** Names the results tab, with the progress of a search behind it. */
export function ResultsTabLabel(props: ResultsNews) {
  const { t } = useTranslation('page_optimize')
  const running = useSearchState((state) => state.status === 'running')
  const percent = useSearchState(progressPercent)
  const found = useNewResultCount(props)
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
      {found !== undefined && (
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
export function SearchFinished(props: ResultsNews) {
  const { t } = useTranslation('page_optimize')
  const found = useNewResultCount(props)
  return (
    <span role="status" style={visuallyHidden}>
      {found !== undefined && t('buildsFound', { count: found })}
    </span>
  )
}

/** Says why a running search ended. The edit can come from either tab. */
export function SearchStopped({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation(['page_optimize', 'ui', 'charNames_gen'])
  const search = useSearch()
  const reason = useSearchState((state) => state.stopped)
  const agent = useSearchState((state) => state.stoppedFor)
  const { issue } = useContext(TargetChoiceContext)
  if (!reason) return null
  return (
    <Alert
      severity="warning"
      sx={{ py: 0, alignItems: 'center' }}
      action={
        <>
          {/* The page says what a search needs then. */}
          {!issue && (
            <Button
              color="inherit"
              variant="outlined"
              size="small"
              onClick={onStart}
              sx={{ minHeight: { xs: 44, sm: 32 } }}
            >
              {t('restartSearch')}
            </Button>
          )}
          <IconButton
            color="inherit"
            aria-label={t('ui:close')}
            onClick={search.cancel}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </>
      }
    >
      {agent
        ? t(`searchStoppedFor.${reason}`, {
            agent: t(`charNames_gen:${agent}`),
          })
        : t(`searchStopped.${reason}`)}
    </Alert>
  )
}
