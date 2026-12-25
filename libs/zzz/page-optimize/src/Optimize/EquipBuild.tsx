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
import { Button, Typography } from '@mui/material'
import { useContext, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { focusSearchControls, searchControlsId } from '../optimizeSections'
import { EquipReview, SwapRows } from './EquipReview'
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
  const { record, showSwaps } = useContext(EquipActionsContext)!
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
    if (locked) showSwaps({ plan: current, name, previous })
    else if (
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
          aria-disabled={equipped}
          aria-label={t(
            equipped
              ? 'equippedBuild'
              : locked
                ? 'showSwapsBuild'
                : previous
                  ? 'reviewBuild'
                  : 'equipBuild',
            { name }
          )}
          onClick={equip}
        >
          {t(
            equipped
              ? 'equipped'
              : locked
                ? 'showSwaps'
                : previous
                  ? 'review'
                  : 'eq'
          )}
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
        <EquipReview
          title={t('equipTitle', { name, agent })}
          onClose={() => setPreview(undefined)}
          actions={
            <>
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
            </>
          }
        >
          {previous && (
            <Typography sx={{ overflowWrap: 'anywhere' }}>
              {t('reviewPrevious', { search: previous })}
            </Typography>
          )}
          <SwapRows {...preview} />
        </EquipReview>
      )}
    </>
  )
}
