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
import { useResolvedOptTarget } from '@genshin-optimizer/zzz/formula-ui'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
import { HitRow, type RowControl } from './HitRow'
import { TargetPicker } from './TargetPicker'
import { useDraft } from './useDraft'
import { useEditHits, useHitIssues, useTargetName } from './useTargetHits'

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
  const { hits, several } = useResolvedOptTarget()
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
            {hits.map((hit, i) => (
              <HitRow
                key={i}
                hit={hit}
                index={i}
                last={i === hits.length - 1}
                issue={issues[i]}
                onMove={(to) => move(i, to)}
                onRemove={() => remove(i)}
              />
            ))}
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

/** An empty name removes it. */
function NameField() {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const draft = useDraft(
    useTargetName() ?? '',
    (text) => text.trim(),
    (name) => database.teams.setTargetName(key, name)
  )
  return (
    <TextField
      {...draft}
      size="small"
      fullWidth
      label={t('hitList.name')}
      slotProps={{
        htmlInput: { maxLength: maxTargetNameLength, autoComplete: 'off' },
      }}
      // Room for the label above the border
      sx={{ '&&': { mt: 2 } }}
    />
  )
}
