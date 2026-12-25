import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import {
  HitStunned,
  OptTargetDebugHelp,
  TargetHitLabel,
  useResolvedOptTarget,
  useSetupOwner,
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
  Fragment,
  type Ref,
  Suspense,
  useContext,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { targetButtonId } from '../optimizeSections'
import { TargetChoiceContext } from '../targetChoice'
import { TargetPicker } from './TargetPicker'
import { useHitIssues, useTargetName } from './useTargetHits'

/** Between the hits in the label of a target */
export const hitSeparator = ' + '

export type OptTargetHandle = {
  focus(): void
  click(): void
  /** Names the target, with the counts and Stunned states of several hits */
  getLabel(): string | undefined
}

/**
 * Opens the picker for one hit, but the list for several. For the target of
 * another Agent, it opens the choice between those of the squad.
 */
export function OptSelector({
  ref,
  agent,
  onEditHits,
  onChooseAgent,
}: {
  ref?: Ref<OptTargetHandle>
  /** Whose target the player chose, if not the Agent's own. */
  agent?: CharacterKey | undefined
  onEditHits: () => void
  onChooseAgent: () => void
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { database } = useDatabaseContext()
  const key = useSetupOwner()!
  const target = useResolvedOptTarget()
  const { ref: currentRef, recommended, hits, several } = target
  // What is resolved is then the own target, which isn't the one chosen.
  const lost = !!useContext(TargetChoiceContext).issue
  const available = target.available && !lost
  const issues = useHitIssues()
  const name = useTargetName()
  const id = targetButtonId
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
        onClick={(event) => {
          if (agent) onChooseAgent()
          else if (several) onEditHits()
          else if (anchor) dismiss()
          else setAnchor(event.currentTarget)
        }}
        onKeyDown={(event) => {
          // The other two open like any other dialog
          if (agent || several) return
          if (event.key === 'Enter' || event.key === 'ArrowDown') {
            event.preventDefault()
            setAnchor(event.currentTarget)
          }
        }}
        color={available ? 'success' : 'inherit'}
        variant="outlined"
        startIcon={
          !available ? (
            <WarningAmberIcon color="warning" />
          ) : (
            !!issues.count && (
              <WarningAmberIcon
                color="warning"
                titleAccess={t('hitsNotCounted', { count: issues.count })}
              />
            )
          )
        }
        sx={{
          minHeight: { xs: 44, sm: 36 },
          minWidth: 0,
          flex: '1 1 0',
          maxWidth: { sm: 640 },
          justifyContent: 'flex-start',
          textAlign: 'start',
          '& .MuiButton-endIcon': { ml: 'auto' },
          ...(!available && { borderColor: 'text.secondary' }),
        }}
      >
        {currentRef || lost ? (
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
              // Phones leave it out for a chosen target of the Agent
              sx={{
                flexShrink: 0,
                ...(available &&
                  !agent &&
                  !recommended && {
                    '@media (max-width: 599.95px)': visuallyHidden,
                  }),
              }}
            >
              {agent
                ? t('targetAgent.of', { agent: t(`charNames_gen:${agent}`) })
                : t(
                    !available
                      ? 'unavailableTarget'
                      : recommended
                        ? 'recommendedTarget'
                        : 'target'
                  )}
            </Box>
            {agent && !available && <span>{t('unavailableTarget')}</span>}
            <Box
              sx={{
                display: 'flex',
                columnGap: 0.75,
                alignItems: 'center',
                minWidth: 0,
                // Phones have no room for the counts next to the name.
                ...(several && {
                  flexDirection: { xs: 'column', sm: 'row' },
                  alignItems: { xs: 'flex-start', sm: 'center' },
                }),
              }}
            >
              {lost ? null : several ? (
                <>
                  {name ? (
                    <>
                      <span>{name}</span>{' '}
                      <Box
                        component="span"
                        sx={{ flexShrink: 0, color: 'text.secondary' }}
                      >
                        {t('hits', { count: hits.length })}
                      </Box>
                    </>
                  ) : (
                    <>
                      <TargetHitLabel hit={target} inline />
                      <Box component="span" sx={{ flexShrink: 0 }}>
                        <strong>
                          {t('hitCount', { value: target.count })}
                        </strong>{' '}
                        {target.stunned !== undefined && (
                          <>
                            <HitStunned hit={target} />{' '}
                          </>
                        )}
                        {t('moreHits', { count: hits.length - 1 })}
                      </Box>
                    </>
                  )}
                  <span ref={label} hidden>
                    {hits.map((hit, i) => (
                      <Fragment key={i}>
                        {!!i && hitSeparator}
                        <TargetHitLabel hit={hit} inline />{' '}
                        {t('hitCount', { value: hit.count })}
                        {hit.stunned !== undefined && ' '}
                        <HitStunned hit={hit} />
                      </Fragment>
                    ))}
                  </span>
                </>
              ) : (
                <>
                  <Box
                    component="span"
                    ref={label}
                    sx={{ display: 'contents' }}
                  >
                    <TargetHitLabel hit={target} inline />
                  </Box>
                  {target.tag && (
                    <OptTargetDebugHelp
                      tag={target.tag}
                      calcRead={target.calcRead}
                    />
                  )}
                </>
              )}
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
              <TargetPicker
                currentRef={currentRef}
                onSelect={(ref) => {
                  database.teams.setTargetHit(key, ref)
                  dismiss()
                }}
              />
            </Suspense>
          </Paper>
        </ClickAwayListener>
      </Popper>
    </>
  )
}
