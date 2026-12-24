import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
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
import CheckIcon from '@mui/icons-material/Check'
import CheckroomIcon from '@mui/icons-material/Checkroom'
import {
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
    planBuildEquip(database, key, last.build, true)?.slots.length !== 0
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
    const current = planBuildEquip(database, key, build, saved)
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
        >
          <DialogTitle id={titleId}>
            {t('equipTitle', { name, agent })}
          </DialogTitle>
          <DialogContent dividers>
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

function TransferPreview({ plan }: { plan: BuildEquipPlan }) {
  const { t } = useTranslation([
    'page_optimize',
    'charNames_gen',
    'discNames_gen',
    'wengineNames_gen',
  ])
  const owners = new Set<CharacterKey>([plan.agent])
  for (const { incoming } of plan.slots)
    if (incoming.location) owners.add(incoming.location)

  function label(item: BuildEquipPlan['slots'][number]['displaced']) {
    if (!item) return t('emptySlot')
    return 'slotKey' in item
      ? t('equipDisc', {
          name: t(`discNames_gen:${item.setKey}`),
          level: item.level,
        })
      : t('equipEngine', {
          name: t(`wengineNames_gen:${item.key}`),
          level: item.level,
          phase: item.phase,
        })
  }
  return (
    <Stack spacing={2}>
      {[...owners].map((owner) => (
        <Stack key={owner} spacing={0.5}>
          <Typography
            component="h3"
            variant="subtitle1"
            sx={{ fontWeight: 'bold' }}
          >
            {t(`charNames_gen:${owner}`)}
          </Typography>
          {plan.slots.map(({ incoming, displaced }) => {
            const target = owner === plan.agent
            if (!target && incoming.location !== owner) return null
            return (
              <Typography key={incoming.id} variant="body2">
                <strong>
                  {'slotKey' in incoming
                    ? t('equipSlot', { slot: incoming.slotKey })
                    : t('equipEngineSlot')}
                </strong>{' '}
                {t('equipExchange', {
                  before: label(target ? displaced : incoming),
                  after: label(target ? incoming : displaced),
                })}
              </Typography>
            )
          })}
        </Stack>
      ))}
      {!!plan.kept.length && (
        <Typography variant="body2">
          {t('equipKeptSlots', {
            slots: plan.kept
              .map((slot) =>
                slot === 'wengine' ? t('wengine') : t('discSlot', { slot })
              )
              .join(', '),
          })}
        </Typography>
      )}
    </Stack>
  )
}
