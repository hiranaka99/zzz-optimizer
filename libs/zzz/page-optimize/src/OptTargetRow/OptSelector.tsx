import {
  OptTargetDebugHelp,
  OptTargetSelectedLabel,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import {
  Box,
  Button,
  ClickAwayListener,
  Paper,
  Popper,
  Skeleton,
} from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import {
  type Ref,
  Suspense,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { TargetPicker } from './TargetPicker'

export type OptTargetHandle = {
  focus(): void
  click(): void
  getLabel(): string | undefined
}

export function OptSelector({ ref }: { ref?: Ref<OptTargetHandle> }) {
  const { t } = useTranslation('page_optimize')
  const { ref: currentRef, recommended, tag, calcRead } = useResolvedOptTarget()
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  useImperativeHandle(
    ref,
    () => ({
      focus: () => button.current?.focus(),
      click: () => button.current?.click(),
      getLabel: () => label.current?.textContent.trim(),
    }),
    []
  )
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  function dismiss() {
    setAnchor(null)
    anchor?.focus({ preventScroll: true })
  }

  return (
    <>
      <Button
        ref={button}
        id={id}
        aria-haspopup="dialog"
        aria-controls={anchor ? `${id}-picker` : undefined}
        aria-expanded={!!anchor}
        endIcon={<KeyboardArrowDownIcon />}
        onMouseDown={(event) => {
          // Keep the search from dismissing on blur before the toggle click.
          if (anchor) event.preventDefault()
        }}
        onClick={(event) =>
          anchor ? dismiss() : setAnchor(event.currentTarget)
        }
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === 'ArrowDown') {
            event.preventDefault()
            setAnchor(event.currentTarget)
          }
        }}
        color={tag ? 'success' : 'inherit'}
        variant="outlined"
        startIcon={!tag && <WarningAmberIcon color="warning" />}
        sx={{
          minHeight: { xs: 44, sm: 36 },
          minWidth: 0,
          flex: '1 1 0',
          maxWidth: { sm: 640 },
          justifyContent: 'flex-start',
          textAlign: 'start',
          '& .MuiButton-endIcon': { ml: 'auto' },
          ...(!tag && { borderColor: 'text.secondary' }),
        }}
      >
        {currentRef ? (
          <Box
            sx={{
              display: 'flex',
              // Phones put the status above the name
              flexDirection: { xs: 'column', sm: 'row' },
              alignItems: { xs: 'flex-start', sm: 'center' },
              columnGap: 0.75,
              minWidth: 0,
              overflow: 'hidden',
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
            }}
          >
            <Box
              component="strong"
              // Phones leave it out for a chosen target
              sx={{
                flexShrink: 0,
                ...(tag &&
                  !recommended && {
                    '@media (max-width: 599.95px)': visuallyHidden,
                  }),
              }}
            >
              {t(
                !tag
                  ? 'unavailableTarget'
                  : recommended
                    ? 'recommendedTarget'
                    : 'target'
              )}
            </Box>
            <Box
              sx={{
                display: 'flex',
                gap: 0.75,
                alignItems: 'center',
                minWidth: 0,
              }}
            >
              <Box component="span" ref={label} sx={{ display: 'contents' }}>
                <OptTargetSelectedLabel
                  formulaRef={currentRef}
                  attribute={tag?.attribute}
                  inline
                />
              </Box>
              {tag && <OptTargetDebugHelp tag={tag} calcRead={calcRead} />}
            </Box>
          </Box>
        ) : (
          t('selectTarget')
        )}
      </Button>
      <Popper
        role="presentation"
        disablePortal
        anchorEl={anchor}
        open={!!anchor}
        placement="bottom-start"
        sx={{ zIndex: 1 }}
      >
        <ClickAwayListener onClickAway={dismiss}>
          <Paper
            role="dialog"
            id={`${id}-picker`}
            aria-labelledby={id}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                dismiss()
              }
            }}
            onBlur={(event) => {
              if (
                event.relatedTarget &&
                !event.currentTarget.contains(event.relatedTarget)
              )
                setAnchor(null)
            }}
            sx={{
              width: 440,
              maxWidth: 'calc(100vw - 16px)',
              maxHeight: '60dvh',
              overflow: 'auto',
              p: 1,
              bgcolor: 'contentNormal.main',
              border: 1,
              borderColor: 'secondary.main',
              boxShadow: 8,
            }}
          >
            <Suspense fallback={<Skeleton height={64} />}>
              <TargetPicker currentRef={currentRef} onSelect={dismiss} />
            </Suspense>
          </Paper>
        </ClickAwayListener>
      </Popper>
    </>
  )
}
