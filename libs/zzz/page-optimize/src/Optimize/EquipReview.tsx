import type {
  BuildEquipPlan,
  Equipment,
  SwapProgress,
} from '@genshin-optimizer/zzz/db'
import { CompactDiscCard } from '@genshin-optimizer/zzz/ui/disc'
import { useGearMoves } from '@genshin-optimizer/zzz/ui/gear-move'
import { CompactWengineCard } from '@genshin-optimizer/zzz/ui/wengine'
import CheckIcon from '@mui/icons-material/Check'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import {
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material'
import type { TFunction } from 'i18next'
import { type ReactNode, useEffect, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { slotNames } from './savedBuildName'

/** Describes the search that builds came from, if its inputs changed since. */
export type PreviousSearch = string

/** The dialog with the swaps of a build, to confirm or to make in the game. */
export function EquipReview({
  title,
  onClose,
  actions,
  children,
}: {
  title: string
  onClose: () => void
  actions: ReactNode
  children: ReactNode
}) {
  const titleId = useId()
  // It would cover the buttons, and its Undo could change what is reviewed.
  const { dismiss: dismissMove } = useGearMoves()
  useEffect(() => dismissMove(), [dismissMove])
  return (
    <Dialog
      open
      aria-labelledby={titleId}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      // The gear cards need this room on a 320px screen.
      slotProps={{
        paper: {
          sx: { mx: { xs: 1, sm: 4 }, width: { xs: 'calc(100% - 16px)' } },
        },
      }}
    >
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>{children}</Stack>
      </DialogContent>
      <DialogActions>{actions}</DialogActions>
    </Dialog>
  )
}

/** What changes in each slot, and what the Agents involved are left without. */
export function SwapRows({
  agent,
  slots,
  kept,
  empty,
  finished = false,
}: Pick<BuildEquipPlan, 'agent' | 'kept' | 'empty'> & {
  slots: SwapRowProps[]
  finished?: boolean
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const filled = kept.filter((slot) => !empty[agent]?.includes(slot))
  return (
    <>
      {Object.entries(empty).map(([agent, slots]) => (
        <Typography key={agent}>
          {t(finished ? 'swapsLeftEmpty' : 'equipLeavesEmpty', {
            count: slots.length,
            agent: t(`charNames_gen:${agent}`),
            slots: slotNames(t, slots),
          })}
        </Typography>
      ))}
      <Stack component="ul" spacing={2} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {slots.map((slot) => (
          <SwapRow key={slot.incoming.id} {...slot} />
        ))}
      </Stack>
      {!!filled.length && (
        <Typography variant="body2">
          {t('equipKeptSlots', {
            slots: slotNames(t, filled),
          })}
        </Typography>
      )}
    </>
  )
}

type SwapRowProps = BuildEquipPlan['slots'][number] &
  Partial<Pick<SwapProgress, 'planned' | 'state'>>

function SwapRow({
  incoming,
  displaced,
  planned = incoming,
  state = 'left',
}: SwapRowProps) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { location } = incoming
  const agent = location && t(`charNames_gen:${location}`)
  const place = () => {
    if (state === 'gone') return t('swapGone')
    if (!agent) return t('equipInInventory')
    const moved = state === 'left' && location !== planned.location
    return t(moved ? 'swapMoved' : 'equipWornBy', { agent })
  }
  return (
    <li>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Typography
          component="h3"
          variant="subtitle1"
          sx={{ fontWeight: 'bold' }}
        >
          {'slotKey' in incoming
            ? t('equipSlot', { slot: incoming.slotKey })
            : t('equipEngineSlot')}
        </Typography>
        {state === 'done' && (
          <Typography sx={{ display: 'flex', gap: 0.5 }}>
            <CheckIcon color="success" />
            {t('swapDone')}
          </Typography>
        )}
        {state === 'gone' && <WarningAmberIcon color="warning" />}
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: 1,
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(2, minmax(0, 1fr))',
          },
        }}
      >
        <Piece item={incoming} planned={planned} place={place()} />
        {displaced ? (
          <Piece
            item={displaced}
            replaced
            place={agent ? t('equipGoesTo', { agent }) : t('equipToInventory')}
          />
        ) : (
          state === 'left' && (
            <Typography variant="body2">{t('equipFillsEmpty')}</Typography>
          )
        )}
      </Box>
    </li>
  )
}

/** Says if a piece no longer has the level or stats that the list first showed. */
function changeNote(
  t: TFunction<'page_optimize'>,
  item: Equipment,
  planned: Equipment
) {
  if (item.level !== planned.level)
    return t('swapLevelled', { level: planned.level })
  // The rest, such as its lock, doesn't show in the list.
  const stats = (piece: Equipment) =>
    'slotKey' in piece
      ? JSON.stringify(piece.substats)
      : `${piece.phase}:${piece.modification}`
  return stats(item) !== stats(planned) && t('swapChanged')
}

/** The card has the set and phase only as pictures, so they are also in words. */
function Piece({
  item,
  planned = item,
  place,
  replaced = false,
}: {
  item: Equipment
  planned?: Equipment
  place: string
  replaced?: boolean
}) {
  const { t } = useTranslation([
    'page_optimize',
    'discNames_gen',
    'wengineNames_gen',
  ])
  const name =
    'slotKey' in item
      ? t('equipDisc', {
          name: t(`discNames_gen:${item.setKey}`),
          level: item.level,
        })
      : t('equipEngine', {
          name: t(`wengineNames_gen:${item.key}`),
          level: item.level,
          phase: item.phase,
        })
  const changed = changeNote(t, item, planned)
  return (
    <Stack spacing={0.5} sx={{ justifyContent: 'space-between' }}>
      <div>
        <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
          {replaced ? t('equipReplaces', { name }) : name}
        </Typography>
        <Typography variant="body2">{place}</Typography>
        {changed && <Typography variant="body2">{changed}</Typography>}
      </div>
      {'slotKey' in item ? (
        <CompactDiscCard disc={item} slotKey={item.slotKey} />
      ) : (
        <CompactWengineCard wengine={item} />
      )}
    </Stack>
  )
}
