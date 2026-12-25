import {
  type FormulaRef,
  maxTargetHits,
  maxTargetNameLength,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { isDamageRef } from '@genshin-optimizer/zzz/formula'
import {
  TargetHitLabel,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import AddIcon from '@mui/icons-material/Add'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import CloseIcon from '@mui/icons-material/Close'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Skeleton,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import { Suspense, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { HitOptions } from './HitOptions'
import { TargetPicker } from './TargetPicker'
import { useEditHits, useHitIssues, useTargetName } from './useTargetHits'

type RowControl = 'count' | 'up' | 'down' | 'remove'
/** What gets the focus once the edit shows. The first one that it can go to. */
type NextFocus = { index: number; controls: RowControl[] } | 'add'

/** Lets the player combine hits, each with a count and a Stunned state. */
export function HitList({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('sm'))
  const { hits, several, enemyStunned } = useResolvedOptTarget()
  const { issues } = useHitIssues()
  const edit = useEditHits()
  const titleId = useId()
  const reasonId = useId()
  const [adding, setAdding] = useState(false)
  const [message, setMessage] = useState('')
  const list = useRef<HTMLOListElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const nextFocus = useRef<NextFocus>(undefined)
  useLayoutEffect(() => {
    const next = nextFocus.current
    if (!next) return
    nextFocus.current = undefined
    if (next === 'add') {
      addButton.current?.focus()
      return
    }
    const row = list.current?.children[next.index]
    const controls = next.controls.map((control) =>
      row?.querySelector<HTMLElement>(`[data-control="${control}"]:enabled`)
    )
    ;(controls.find(Boolean) ?? addButton.current)?.focus()
  })

  const [first] = hits
  const reason =
    first?.ref && !isDamageRef(first.ref)
      ? t('hitList.firstNotDamage')
      : hits.length >= maxTargetHits
        ? t('hitList.full', { max: maxTargetHits })
        : undefined

  function stopAdding() {
    setAdding(false)
    nextFocus.current = 'add'
  }
  function add(ref: FormulaRef) {
    setAdding(false)
    if (!edit((hits) => [...hits, { ref, count: 1 }])) {
      nextFocus.current = 'add'
      return
    }
    nextFocus.current = { index: hits.length, controls: ['count'] }
    setMessage(t('hitList.added', { number: hits.length + 1 }))
  }
  function move(index: number, to: number) {
    const moved = edit((hits) => {
      const rest = hits.filter((_, i) => i !== index)
      return [...rest.slice(0, to), hits[index], ...rest.slice(to)]
    })
    if (!moved) return
    nextFocus.current = {
      index: to,
      controls: to < index ? ['up', 'down'] : ['down', 'up'],
    }
    setMessage(t('hitList.moved', { number: to + 1, total: hits.length }))
  }
  function remove(index: number) {
    if (!edit((hits) => hits.filter((_, i) => i !== index))) return
    nextFocus.current = {
      index: Math.min(index, hits.length - 2),
      controls: ['remove'],
    }
    setMessage(t('hitList.removed', { number: index + 1 }))
  }

  return (
    <Dialog
      open={open}
      onClose={(_, by) =>
        adding && by === 'escapeKeyDown' ? stopAdding() : onClose()
      }
      aria-labelledby={titleId}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
      slotProps={{
        paper: {
          sx: { bgcolor: 'contentNormal.main', backgroundImage: 'none' },
        },
        transition: {
          onExited: () => {
            setAdding(false)
            setMessage('')
          },
        },
      }}
    >
      <DialogTitle
        id={titleId}
        sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}
      >
        {t('hitList.title')}
        <IconButton
          aria-label={t('hitList.close')}
          onClick={onClose}
          sx={{ ml: 'auto', mr: -1, width: 44, height: 44 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 1, sm: 2 }, pb: 1 }}>
        <Stack spacing={1}>
          <Typography variant="body2" color="text.secondary">
            {t('hitList.help')}
          </Typography>
          {several && <NameField />}
          <Box
            ref={list}
            component="ol"
            aria-label={t('hitList.hits')}
            sx={{ m: 0, p: 0, listStyle: 'none' }}
          >
            {hits.map((hit, i) => {
              const number = i + 1
              const issue = issues[i]
              return (
                <Box
                  key={i}
                  component="li"
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 1,
                    py: 1,
                    borderTop: 1,
                    borderColor: 'divider',
                    '&:last-child': { borderBottom: 1, borderColor: 'divider' },
                  }}
                >
                  <Box sx={{ flex: '1 1 14rem', minWidth: 0 }}>
                    <TargetHitLabel hit={hit} />
                    {issue && (
                      <Typography variant="body2" color="warning.light">
                        {t(`hitList.${issue}`)}
                      </Typography>
                    )}
                  </Box>
                  {several && (
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <Box component="span" aria-hidden sx={{ mr: 0.75 }}>
                        ×
                      </Box>
                      <CountField
                        label={t('hitList.count', { number })}
                        count={hit.count}
                        onChange={(count) =>
                          edit((hits) =>
                            hits.map((hit, at) =>
                              at === i ? { ...hit, count } : hit
                            )
                          )
                        }
                      />
                      <IconButton
                        data-control="up"
                        aria-label={t('hitList.moveUp', { number })}
                        disabled={!i}
                        onClick={() => move(i, i - 1)}
                        sx={{ width: 44, height: 44 }}
                      >
                        <ArrowUpwardIcon />
                      </IconButton>
                      <IconButton
                        data-control="down"
                        aria-label={t('hitList.moveDown', { number })}
                        disabled={number === hits.length}
                        onClick={() => move(i, i + 1)}
                        sx={{ width: 44, height: 44 }}
                      >
                        <ArrowDownwardIcon />
                      </IconButton>
                      <IconButton
                        data-control="remove"
                        aria-label={t('hitList.remove', { number })}
                        onClick={() => remove(i)}
                        sx={{ width: 44, height: 44 }}
                      >
                        <DeleteForeverIcon />
                      </IconButton>
                    </Box>
                  )}
                  <Box
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 1,
                      flexBasis: '100%',
                      '&:empty': { display: 'none' },
                    }}
                  >
                    {several && (
                      <FormControlLabel
                        label={t('hitList.stunned')}
                        control={
                          <Checkbox
                            checked={hit.stunned ?? enemyStunned}
                            onChange={(_, stunned) =>
                              edit((hits) =>
                                hits.map((hit, at) =>
                                  at === i ? { ...hit, stunned } : hit
                                )
                              )
                            }
                            slotProps={{
                              input: {
                                'aria-label': t('hitList.stunnedHit', {
                                  number,
                                }),
                              },
                            }}
                          />
                        }
                        sx={{ minHeight: 44, mr: 0.5 }}
                      />
                    )}
                    <HitOptions hit={hit} index={i} damageOnly={several} />
                  </Box>
                </Box>
              )
            })}
          </Box>
          {adding ? (
            <Box role="group" aria-label={t('hitList.addHit')}>
              <Typography variant="body2" color="text.secondary">
                {t('hitList.damageOnly')}
              </Typography>
              <Suspense fallback={<Skeleton height={64} />}>
                <TargetPicker damageOnly onSelect={add} />
              </Suspense>
              <Button variant="text" color="inherit" onClick={stopAdding}>
                {t('cancel')}
              </Button>
            </Box>
          ) : (
            <Box>
              <Button
                ref={addButton}
                variant="outlined"
                color="inherit"
                startIcon={<AddIcon />}
                disabled={!!reason}
                aria-describedby={reason && reasonId}
                onClick={() => {
                  setMessage('')
                  setAdding(true)
                }}
                sx={{ minHeight: 44 }}
              >
                {t('hitList.addHit')}
              </Button>
            </Box>
          )}
          {/* Stays mounted, so that a new reason is announced */}
          <Typography id={reasonId} variant="body2" aria-live="polite">
            {reason}
          </Typography>
          <Box role="status" style={visuallyHidden}>
            {message}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('hitList.done')}</Button>
      </DialogActions>
    </Dialog>
  )
}

/** Saves on Enter or when it is left. An empty name removes it. */
function NameField() {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const name = useTargetName() ?? ''
  const [text, setText] = useState(name)
  const [shown, setShown] = useState(name)
  if (shown !== name) {
    setShown(name)
    setText(name)
  }
  function save() {
    const next = text.trim()
    setText(next)
    if (next !== name) database.teams.setTargetName(key, next)
  }
  return (
    <TextField
      size="small"
      fullWidth
      label={t('hitList.name')}
      value={text}
      onChange={({ target }) => setText(target.value)}
      onBlur={save}
      onKeyDown={({ key }) => key === 'Enter' && save()}
      slotProps={{
        htmlInput: { maxLength: maxTargetNameLength, autoComplete: 'off' },
      }}
      // Room for the label above the border
      sx={{ '&&': { mt: 2 } }}
    />
  )
}

/** Saves on Enter or when it is left. Anything but a count goes back. */
function CountField({
  label,
  count,
  onChange,
}: {
  label: string
  count: number
  onChange: (count: number) => void
}) {
  const [text, setText] = useState(String(count))
  const [shown, setShown] = useState(count)
  if (shown !== count) {
    setShown(count)
    setText(String(count))
  }
  function save() {
    const next = Number(text.replace(',', '.'))
    if (next > 0 && Number.isFinite(next)) {
      setText(String(next))
      if (next !== count) onChange(next)
    } else setText(String(count))
  }
  return (
    <TextField
      size="small"
      value={text}
      onChange={({ target }) => setText(target.value)}
      onFocus={({ target }) => target.select()}
      onBlur={save}
      onKeyDown={({ key }) => key === 'Enter' && save()}
      slotProps={{
        htmlInput: {
          // An excess property for its type
          ...{ 'data-control': 'count' },
          'aria-label': label,
          inputMode: 'decimal',
          autoComplete: 'off',
        },
      }}
      sx={{ width: '5.5rem' }}
    />
  )
}
