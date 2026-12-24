import {
  getUnitStr,
  objKeyMap,
  valueString,
} from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import {
  maxCopies,
  planBuildEquip,
  type SavedBuild,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useDiscs,
  useSavedBuilds,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import {
  BuildCalcProvider,
  OptTargetSelectedLabel,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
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
import {
  memo,
  Suspense,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { SectionHeading } from '../SectionHeading'
import { BuildRow } from './BuildRow'
import { Comparison } from './BuildSummary'
import { EquipBuild, EquipConfirmation } from './EquipBuild'
import { BuildNameDialog, SaveBuild } from './SaveBuild'

/** Everything in it works while Live Import locks the inventory. */
export const SavedBuilds = memo(function SavedBuilds() {
  const { t } = useTranslation('page_optimize')
  const builds = useSavedBuilds(useCharacterContext()!.key)
  const baseValue = useEquippedOptTargetValue()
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
        {t(builds.length ? 'savedBuildsHelp' : 'noSavedBuilds')}
        {builds.some(({ automatic }) => automatic) &&
          ` ${t('savedCopiesHelp', { number: maxCopies })}`}
      </Typography>
      {builds.map((build) => (
        <SavedBuildRow
          key={build.id}
          saved={build}
          baseValue={baseValue}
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
  const { equippedDiscs, equippedWengine } = useCharacterContext()!
  return (
    <SaveBuild
      gear={{
        discIds: objKeyMap(
          allDiscSlotKeys,
          (slot) => equippedDiscs[slot] || undefined
        ),
        wengineId: equippedWengine || undefined,
      }}
      suggestion={t('saveBuild.equippedName')}
      button={(open) => (
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<BookmarkAddIcon />}
          disabled={
            !equippedWengine && !Object.values(equippedDiscs).some(Boolean)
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
  onDelete,
}: {
  saved: SavedBuild
  /** The equipped gear's value for the current target. */
  baseValue: number | undefined
  onDelete: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const character = useCharacterContext()!
  const { gear } = saved
  const name = saved.automatic
    ? // The date tells the copies apart, also in the names of the buttons.
      t('savedCopy', { date: savedTime(t, saved.savedDate) })
    : saved.name || t('unnamedBuild')
  const discs = useDiscs(gear.discIds)
  const wengine = useWengine(gear.wengineId)
  // The plan reads the current gear of the build and Agent from the database.
  const plan = useMemo(
    () => planBuildEquip(database, character.key, gear, true),
    [database, character, gear, discs, wengine]
  )
  const { ref, tag } = useResolvedOptTarget()
  const emptySlots = [
    ...(wengine ? [] : [t('wengine')]),
    ...allDiscSlotKeys
      .filter((slot) => !discs[slot])
      .map((slot) => t('discSlot', { slot })),
  ]
  return (
    <BuildRow
      build={gear}
      title={name}
      name={name}
      discs={discs}
      wengine={wengine}
      dim={tag && ref?.dim}
      score={
        <>
          <Typography sx={{ fontWeight: 'bold' }}>{name}</Typography>
          {/* A new W-Engine loads its sheet first */}
          <Suspense fallback={null}>
            <BuildCalcProvider
              discIds={gear.discIds}
              wengineId={gear.wengineId}
            >
              <CurrentScore baseValue={baseValue} />
            </BuildCalcProvider>
          </Suspense>
          {!!emptySlots.length && (
            <Typography variant="body2" sx={{ color: 'warning.light' }}>
              {plan
                ? t('emptySlots', { slots: emptySlots.join(', ') })
                : t('noPiecesLeft')}
            </Typography>
          )}
          {!saved.automatic && <SavedFrom saved={saved} />}
        </>
      }
      actions={
        <>
          <RenameBuild id={saved.id} name={name} />
          <DeleteBuild id={saved.id} name={name} onDelete={onDelete} />
          <EquipBuild plan={plan} build={gear} name={name} saved />
        </>
      }
    />
  )
}

/** Scores the gear of the calculator around it for the current target. */
function CurrentScore({ baseValue }: { baseValue: number | undefined }) {
  const { t } = useTranslation('page_optimize')
  const { ref, tag } = useResolvedOptTarget()
  const value = useEquippedOptTargetValue()
  if (!ref || !tag || value === undefined || !Number.isFinite(value))
    return null
  const unit = getUnitStr(tag.q ?? '')
  return (
    <>
      <Typography component="div">
        {ref.sheet === 'stat' ? (
          <OptTargetSelectedLabel formulaRef={ref} inline />
        ) : (
          t([`metric.${ref.dim}`, 'unknownMetric'])
        )}{' '}
        <strong>{valueString(value, unit)}</strong>
      </Typography>
      {baseValue !== undefined && Number.isFinite(baseValue) && (
        <Comparison
          value={value}
          base={baseValue}
          label={t('vsEquipped', { score: valueString(baseValue, unit) })}
        />
      )}
    </>
  )
}

const savedTime = (t: TFunction<'page_optimize'>, date: number) =>
  date ? new Date(date).toLocaleString() : t('unknownTime')

/** When it was saved, and which search found it. */
function SavedFrom({ saved: { savedDate, search } }: { saved: SavedBuild }) {
  const { t } = useTranslation('page_optimize')
  return (
    <Typography variant="body2" color="text.secondary">
      {t('savedOn', { date: savedTime(t, savedDate) })}
      {search && (
        <>
          <br />
          {t('savedFrom', {
            target: search.targetLabel ?? t('unknownTarget'),
            metric: t([`metric.${search.target?.dim}`, 'unknownMetric']),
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
