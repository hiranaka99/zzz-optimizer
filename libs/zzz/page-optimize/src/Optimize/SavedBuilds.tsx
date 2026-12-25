import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  type BuildEquipPlan,
  maxBeforeCopies,
  planBuildEquip,
  type SavedBuild,
  wornGear,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useDiscs,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import {
  targetMetricKey,
  useEquippedHitTotals,
  useEquippedOptTargetValue,
} from '@genshin-optimizer/zzz/formula-ui'
import { COMMAND_BAR_BOTTOM } from '@genshin-optimizer/zzz/ui/command-bar'
import BookmarkAddIcon from '@mui/icons-material/BookmarkAdd'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import EditIcon from '@mui/icons-material/Edit'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import { memo, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SectionHeading } from '../SectionHeading'
import { useTargetAgent } from '../targetChoice'
import { BuildRow } from './BuildRow'
import { CurrentKeyStats, type PinnedBuild } from './BuildSummary'
import { CurrentScore } from './CurrentScore'
import { EquipBuild, EquipConfirmation } from './EquipBuild'
import { CurrentHits } from './HitShares'
import { type Pin, PinButton } from './PinButton'
import { BuildNameDialog, SaveBuild } from './SaveBuild'
import {
  agentSeparator,
  savedBuildName,
  savedTime,
  slotNames,
} from './savedBuildName'

/** Everything in it works while Live Import locks the inventory. */
export const SavedBuilds = memo(function SavedBuilds({
  builds,
  pinned,
  onPin,
}: {
  builds: SavedBuild[]
  pinned?: PinnedBuild
  /** Missing if there is no other build to compare. */
  onPin?: (pin: Pin | undefined) => void
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const targetAgent = useTargetAgent()
  const baseValue = useEquippedOptTargetValue()
  const baseHits = useEquippedHitTotals()
  const section = useRef<HTMLElement>(null)
  const deleted = useRef(false)
  // The focused button goes away with its build. Stay in the list.
  useEffect(() => {
    if (deleted.current) section.current?.focus({ preventScroll: true })
    deleted.current = false
  }, [builds])
  return (
    <Stack
      component="section"
      ref={section}
      tabIndex={-1}
      aria-label={t('savedBuilds')}
      spacing={1}
      sx={{
        container: 'builds / inline-size',
        scrollMarginTop: `calc(${COMMAND_BAR_BOTTOM} + 8px)`,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          columnGap: 2,
        }}
      >
        <SectionHeading title="savedBuilds" />
        <SaveEquippedGear />
      </Box>
      <EquipConfirmation builds={builds.map(({ gear }) => gear)} />
      <Typography color="text.secondary">
        {!builds.length
          ? t('noSavedBuilds')
          : targetAgent
            ? t('savedBuildsHelpFor', {
                agent: t(`charNames_gen:${targetAgent}`),
              })
            : t('savedBuildsHelp')}
        {builds.some(({ automatic }) => automatic) &&
          ` ${t('savedCopiesHelp', { number: maxBeforeCopies })}`}
      </Typography>
      {builds.map((build) => (
        <SavedBuildRow
          key={build.id}
          saved={build}
          baseValue={baseValue}
          baseHits={baseHits}
          pinned={pinned}
          onPin={onPin}
          onDelete={() => {
            deleted.current = true
          }}
        />
      ))}
    </Stack>
  )
})

function SaveEquippedGear() {
  const { t } = useTranslation('page_optimize')
  const worn = wornGear(useCharacterContext()!)
  return (
    <SaveBuild
      gear={worn}
      suggestion={t('saveBuild.equippedName')}
      button={(open) => (
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<BookmarkAddIcon />}
          disabled={
            !worn.wengineId && !Object.values(worn.discIds).some(Boolean)
          }
          onClick={open}
          sx={{ minHeight: 44 }}
        >
          {t('saveBuild.equipped')}
        </Button>
      )}
    />
  )
}

function SavedBuildRow({
  saved,
  baseValue,
  baseHits,
  pinned,
  onPin,
  onDelete,
}: {
  saved: SavedBuild
  /** The equipped gear's value for the current target. */
  baseValue: number | undefined
  /** What each of several hits adds to that. */
  baseHits: number[] | undefined
  pinned?: PinnedBuild
  onPin?: (pin: Pin | undefined) => void
  onDelete: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const character = useCharacterContext()!
  const targetAgent = useTargetAgent()
  const { gear } = saved
  const isPinned = pinned?.build === gear
  const name = savedBuildName(t, saved)
  const discs = useDiscs(gear.discIds)
  const wengine = useWengine(gear.wengineId)
  // The plan reads the current gear of the build and Agent from the database.
  const plan = useMemo(
    () =>
      planBuildEquip(database, character.key, gear, { allowEmptySlots: true }),
    [database, character, gear, discs, wengine]
  )
  const emptySlots: BuildEquipPlan['kept'] = [
    ...(wengine ? [] : (['wengine'] as const)),
    ...allDiscSlotKeys.filter((slot) => !discs[slot]),
  ]
  return (
    <BuildRow
      build={gear}
      title={name}
      name={name}
      discs={discs}
      wengine={wengine}
      plan={plan}
      keyStats={!targetAgent && <CurrentKeyStats />}
      pinned={pinned}
      score={
        <>
          <Typography sx={{ fontWeight: 'bold' }}>{name}</Typography>
          <CurrentScore
            build={gear}
            pinned={isPinned ? undefined : pinned}
            equippedValue={pinned ? undefined : baseValue}
          />
          {!!emptySlots.length && (
            <Typography variant="body2" sx={{ color: 'warning.light' }}>
              {plan
                ? t('emptySlots', { slots: slotNames(t, emptySlots) })
                : t('noPiecesLeft')}
            </Typography>
          )}
          {!saved.automatic && <SavedFrom saved={saved} />}
        </>
      }
      hits={
        <CurrentHits
          build={gear}
          pinned={isPinned ? undefined : pinned}
          equipped={pinned ? undefined : baseHits}
        />
      }
      actions={
        <>
          {onPin && (
            <PinButton
              pin={{ list: 'saved', id: saved.id }}
              name={name}
              isPinned={isPinned}
              onPin={onPin}
            />
          )}
          <RenameBuild id={saved.id} name={name} />
          <DeleteBuild id={saved.id} name={name} onDelete={onDelete} />
          <EquipBuild plan={plan} build={gear} name={name} saved />
        </>
      }
    />
  )
}

/** When it was saved, and which search found it. */
function SavedFrom({ saved: { savedDate, search } }: { saved: SavedBuild }) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  return (
    <Typography variant="body2" color="text.secondary">
      {t('savedOn', { date: savedTime(t, savedDate) })}
      {search && (
        <>
          <br />
          {t('savedFrom', {
            target: [
              search.targetAgent && t(`charNames_gen:${search.targetAgent}`),
              search.targetName ?? search.targetLabel ?? t('unknownTarget'),
            ]
              .filter(Boolean)
              .join(agentSeparator),
            metric: t([
              targetMetricKey({ several: !!search.hits, ref: search.target }),
              'unknownMetric',
            ]),
            date: savedTime(t, search.buildDate),
          })}
        </>
      )}
    </Typography>
  )
}

function RenameBuild({ id, name }: { id: string; name: string }) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Tooltip title={t('renameBuild', { name })}>
        <IconButton
          sx={{ width: 44, height: 44 }}
          onClick={() => setOpen(true)}
        >
          <EditIcon />
        </IconButton>
      </Tooltip>
      {open && (
        <BuildNameDialog
          title={t('renameBuild', { name })}
          name={name}
          onClose={() => setOpen(false)}
          onSave={(name) => database.generatedBuildList.renameBuild(id, name)}
        />
      )}
    </>
  )
}

function DeleteBuild({
  id,
  name,
  onDelete,
}: {
  id: string
  name: string
  onDelete: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const descriptionId = useId()
  const close = () => setOpen(false)
  return (
    <>
      <Tooltip title={t('deleteBuild', { name })}>
        <IconButton
          sx={{ width: 44, height: 44 }}
          onClick={() => setOpen(true)}
        >
          <DeleteForeverIcon />
        </IconButton>
      </Tooltip>
      <Dialog
        open={open}
        onClose={close}
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        maxWidth="xs"
      >
        <DialogTitle id={titleId}>
          {t('deleteBuildTitle', { name })}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id={descriptionId}>
            {t('deleteBuildDescription')}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button autoFocus variant="text" onClick={close}>
            {t('cancel')}
          </Button>
          <Button
            color="error"
            startIcon={<DeleteForeverIcon />}
            onClick={() => {
              close()
              if (database.generatedBuildList.remove(id)) onDelete()
            }}
          >
            {t('confirmDeleteBuild')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
