import {
  applyBuildEquip,
  type BuildEquipPlan,
  type BuildGear,
  planBuildEquip,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useInventoryLocked,
  useOutdated,
} from '@genshin-optimizer/zzz/db-ui'
import { CompactDiscCard } from '@genshin-optimizer/zzz/ui/disc'
import { CompactWengineCard } from '@genshin-optimizer/zzz/ui/wengine'
import CheckIcon from '@mui/icons-material/Check'
import CheckroomIcon from '@mui/icons-material/Checkroom'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material'
import { useContext, useId, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { focusSearchControls, searchControlsId } from '../optimizeSections'
import { EquipActionsContext, EquipContext } from './EquipSession'
import { slotNames } from './savedBuildName'

// Changing W-Engines can make the selected target and its entire list disappear.
export function EquipConfirmation({
  builds,
}: {
  builds: BuildGear[] | undefined
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const { last } = useContext(EquipContext)!
  if (
    !last ||
    key !== last.change.agent ||
    !builds?.includes(last.build) ||
    planBuildEquip(database, key, last.build, { allowEmptySlots: true })?.slots
      .length !== 0
  )
    return null
  const { name, gain } = last
  const agent = t(`charNames_gen:${key}`)
  return (
    <Typography role="status" sx={{ display: 'flex', gap: 1, my: 0.5 }}>
      <CheckIcon color="success" />
      <span>
        {gain ? (
          <Trans t={t} i18nKey="equipGain" values={{ name, agent, gain }} />
        ) : (
          t('equipSuccess', { name, agent })
        )}
      </span>
    </Typography>
  )
}

/** Describes the run that builds came from, if its inputs have changed since. */
export type PreviousSearch = string

export function EquipBuild({
  plan,
  build,
  name,
  saved = false,
  previous,
  gain,
}: {
  build: BuildGear
  /** The build within a sentence, such as "build 1" or its saved name. */
  name: string
  plan: BuildEquipPlan | undefined
  /** It may have empty slots, and no search can bring its pieces back. */
  saved?: boolean
  previous?: PreviousSearch
  /** How much better it scores than the gear that it would replace. */
  gain?: string
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const { record } = useContext(EquipActionsContext)!
  const locked = useInventoryLocked()
  const outdated = useOutdated()
  const [preview, setPreview] = useState<BuildEquipPlan>()
  if (locked && preview) setPreview(undefined)
  const [lastAction, setLastAction] = useState<{
    build: BuildGear
    result: ReturnType<typeof applyBuildEquip>
  }>()
  // A new search can return the same items at the same rank.
  const result = lastAction?.build === build ? lastAction.result : undefined
  const equipped = plan?.slots.length === 0
  const agent = t(`charNames_gen:${key}`)
  const titleId = useId()
  function confirm(change: BuildEquipPlan) {
    setPreview(undefined)
    const result =
      change.build === build ? applyBuildEquip(database, change) : 'conflict'
    setLastAction({ build, result })
    if (typeof result === 'object')
      record({ change: result, name, build, gain })
  }
  function equip() {
    // Another Agent can take a saved piece without changing this list or
    // the equipped calculator. Capture the review snapshot at click time.
    const current = planBuildEquip(database, key, build, {
      allowEmptySlots: saved,
    })
    if (!current?.slots.length) return
    if (
      previous ||
      current.kept.length ||
      current.slots.some(({ incoming }) => incoming.location)
    )
      setPreview(current)
    else confirm(current)
  }
  return (
    <>
      {!plan ? (
        !saved && (
          <Button
            variant="outlined"
            onClick={() => {
              focusSearchControls()
              document
                .getElementById(searchControlsId)
                ?.scrollIntoView?.({ block: 'start' })
            }}
          >
            {t('backToSearch')}
          </Button>
        )
      ) : (
        <Button
          color="info"
          size="small"
          sx={{ minHeight: { xs: 44, sm: 32 } }}
          variant={equipped ? 'outlined' : 'contained'}
          startIcon={equipped ? <CheckIcon /> : <CheckroomIcon />}
          disabled={locked}
          aria-disabled={equipped || locked}
          aria-label={t(
            equipped
              ? 'equippedBuild'
              : previous
                ? 'reviewBuild'
                : 'equipBuild',
            { name }
          )}
          onClick={equip}
        >
          {t(equipped ? 'equipped' : previous ? 'review' : 'eq')}
        </Button>
      )}
      {/* The app already shows why an outdated tab doesn't save. */}
      {!preview &&
        ((!plan && !saved) || (typeof result === 'string' && !outdated)) && (
          <Typography role="alert" sx={{ flexBasis: '100%' }}>
            {t(
              result === 'failed'
                ? 'equipFailed'
                : saved
                  ? 'equipSavedConflict'
                  : 'equipConflict'
            )}
          </Typography>
        )}
      {preview && !locked && (
        <Dialog
          open
          aria-labelledby={titleId}
          onClose={() => setPreview(undefined)}
          fullWidth
          maxWidth="sm"
          // The gear cards need this room on a 320px screen.
          slotProps={{
            paper: {
              sx: { mx: { xs: 1, sm: 4 }, width: { xs: 'calc(100% - 16px)' } },
            },
          }}
        >
          <DialogTitle id={titleId}>
            {t('equipTitle', { name, agent })}
          </DialogTitle>
          <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
            {previous && (
              <Typography sx={{ mb: 2, overflowWrap: 'anywhere' }}>
                {t('reviewPrevious', { search: previous })}
              </Typography>
            )}
            <TransferPreview plan={preview} />
          </DialogContent>
          <DialogActions>
            <Button
              autoFocus
              variant="text"
              onClick={() => setPreview(undefined)}
            >
              {t('cancel')}
            </Button>
            <Button onClick={() => confirm(preview)}>
              {t('confirmEquip')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}

/** What changes in each slot, and what the Agents involved are left without. */
function TransferPreview({ plan }: { plan: BuildEquipPlan }) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const kept = plan.kept.filter(
    (slot) => !plan.empty[plan.agent]?.includes(slot)
  )
  return (
    <Stack spacing={2}>
      {Object.entries(plan.empty).map(([agent, slots]) => (
        <Typography key={agent}>
          {t('equipLeavesEmpty', {
            count: slots.length,
            agent: t(`charNames_gen:${agent}`),
            slots: slotNames(t, slots),
          })}
        </Typography>
      ))}
      <Stack component="ul" spacing={2} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {plan.slots.map((slot) => (
          <SwapRow key={slot.incoming.id} {...slot} />
        ))}
      </Stack>
      {!!kept.length && (
        <Typography variant="body2">
          {t('equipKeptSlots', {
            slots: slotNames(t, kept),
          })}
        </Typography>
      )}
    </Stack>
  )
}

function SwapRow({ incoming, displaced }: BuildEquipPlan['slots'][number]) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { location } = incoming
  const agent = location && t(`charNames_gen:${location}`)
  return (
    <li>
      <Typography
        component="h3"
        variant="subtitle1"
        sx={{ fontWeight: 'bold' }}
      >
        {'slotKey' in incoming
          ? t('equipSlot', { slot: incoming.slotKey })
          : t('equipEngineSlot')}
      </Typography>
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
        <Piece
          item={incoming}
          place={agent ? t('equipWornBy', { agent }) : t('equipInInventory')}
        />
        {displaced ? (
          <Piece
            item={displaced}
            replaced
            place={agent ? t('equipGoesTo', { agent }) : t('equipToInventory')}
          />
        ) : (
          <Typography variant="body2">{t('equipFillsEmpty')}</Typography>
        )}
      </Box>
    </li>
  )
}

/** The card has the set and phase only as pictures, so they are also in words. */
function Piece({
  item,
  place,
  replaced = false,
}: {
  item: BuildEquipPlan['items'][number]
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
  return (
    <Stack spacing={0.5} sx={{ justifyContent: 'space-between' }}>
      <div>
        <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
          {replaced ? t('equipReplaces', { name }) : name}
        </Typography>
        <Typography variant="body2">{place}</Typography>
      </div>
      {'slotKey' in item ? (
        <CompactDiscCard disc={item} slotKey={item.slotKey} />
      ) : (
        <CompactWengineCard wengineId={item.id} />
      )}
    </Stack>
  )
}
