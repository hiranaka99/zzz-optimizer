import {
  type ResolvedTargetHit,
  TargetHitLabel,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import {
  Box,
  Checkbox,
  FormControlLabel,
  IconButton,
  TextField,
  Typography,
} from '@mui/material'
import { useTranslation } from 'react-i18next'
import { HitOptions } from './HitOptions'
import { useDraft } from './useDraft'
import { useEditHit, type useHitIssues } from './useTargetHits'

/** What an element of a row has as `data-control`, to find it for the focus. */
export type RowControl = 'count' | 'up' | 'down' | 'remove'

/** A hit in the list of a target. A single one only has its options. */
export function HitRow({
  hit,
  index,
  last,
  issue,
  onMove,
  onRemove,
}: {
  hit: ResolvedTargetHit
  index: number
  last: boolean
  issue: ReturnType<typeof useHitIssues>['issues'][number]
  onMove: (to: number) => void
  onRemove: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const { several, enemyStunned } = useResolvedOptTarget()
  const editHit = useEditHit(index)
  const number = index + 1
  return (
    <Box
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
          <Typography variant="body2" sx={{ color: 'warning.light' }}>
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
            onChange={(count) => editHit(() => ({ count }))}
          />
          <IconButton
            data-control="up"
            aria-label={t('hitList.moveUp', { number })}
            disabled={!index}
            onClick={() => onMove(index - 1)}
            sx={{ width: 44, height: 44 }}
          >
            <ArrowUpwardIcon />
          </IconButton>
          <IconButton
            data-control="down"
            aria-label={t('hitList.moveDown', { number })}
            disabled={last}
            onClick={() => onMove(index + 1)}
            sx={{ width: 44, height: 44 }}
          >
            <ArrowDownwardIcon />
          </IconButton>
          <IconButton
            data-control="remove"
            aria-label={t('hitList.remove', { number })}
            onClick={onRemove}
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
                onChange={(_, stunned) => editHit(() => ({ stunned }))}
                slotProps={{
                  input: {
                    'aria-label': t('hitList.stunnedOfHit', { number }),
                  },
                }}
              />
            }
            sx={{ minHeight: 44, mr: 0.5 }}
          />
        )}
        <HitOptions hit={hit} index={index} damageOnly={several} />
      </Box>
    </Box>
  )
}

/** Anything but a count goes back to the saved one. */
function CountField({
  label,
  count,
  onChange,
}: {
  label: string
  count: number
  onChange: (count: number) => void
}) {
  const draft = useDraft(
    String(count),
    (text) => {
      const next = Number(text.replace(',', '.'))
      return next > 0 && Number.isFinite(next) ? String(next) : undefined
    },
    (text) => onChange(Number(text))
  )
  return (
    <TextField
      {...draft}
      size="small"
      onFocus={({ target }) => target.select()}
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
