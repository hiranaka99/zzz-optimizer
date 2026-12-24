import {
  useDataEntryBase,
  useDataManagerSize,
} from '@genshin-optimizer/common/database-ui'
import {
  CardThemed,
  ModalWrapper,
  TextFieldLazy,
} from '@genshin-optimizer/common/ui'
import { range, shouldShowDevComponents } from '@genshin-optimizer/common/util'
import {
  getSlotSummary,
  isOutdated,
  type SlotSummary,
} from '@genshin-optimizer/zzz/db'
import {
  downloadDatabase,
  downloadJSON,
  useDatabaseContext,
  useInventoryLocked,
  useOutdated,
} from '@genshin-optimizer/zzz/db-ui'
import ContentPasteIcon from '@mui/icons-material/ContentPaste'
import Delete from '@mui/icons-material/Delete'
import Download from '@mui/icons-material/Download'
import ImportExport from '@mui/icons-material/ImportExport'
import Upload from '@mui/icons-material/Upload'
import {
  Box,
  Button,
  CardContent,
  Chip,
  Divider,
  Grid,
  Stack,
  Typography,
} from '@mui/material'
import { lazy, Suspense, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { SlotCopyInfo, useRestoreCopy } from './SlotCopy'

const UploadCard = lazy(() =>
  import('./UploadCard.js').then(({ UploadCard }) => ({ default: UploadCard }))
)

export function DatabaseCard() {
  const { t } = useTranslation('page_settings')
  const { database, databases } = useDatabaseContext()
  // Kept above the cards, which remount when another tab swaps the slots.
  const [uploadIndex, setUploadIndex] = useState<number>()
  const { restoring, restore } = useRestoreCopy()
  const slotActions = (index: number) => ({
    restoring,
    onRestore: (header: string) => restore(index, header),
    onUpload: () => setUploadIndex(index),
  })

  return (
    <CardThemed bgt="light">
      <CardContent sx={{ py: 1 }}>
        <Typography variant="subtitle1">{t('DatabaseCard.title')}</Typography>
      </CardContent>
      <Divider />
      {uploadIndex !== undefined && (
        <Suspense fallback={null}>
          <ModalWrapper open onClose={() => setUploadIndex(undefined)}>
            <UploadCard
              index={uploadIndex}
              onClose={() => setUploadIndex(undefined)}
            />
          </ModalWrapper>
        </Suspense>
      )}
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Grid container spacing={2} columns={{ xs: 1, md: 2 }}>
          {range(0, 3).map((i) => (
            <Grid key={i} size={1}>
              {database.dbIndex === i + 1 ? (
                <ActiveDataCard {...slotActions(i)} />
              ) : (
                <DataCard
                  index={i}
                  summary={getSlotSummary(databases, i)}
                  {...slotActions(i)}
                />
              )}
            </Grid>
          ))}
        </Grid>
      </CardContent>
    </CardThemed>
  )
}

type SlotActions = {
  /** A restore is being saved, to this or another slot. */
  restoring: boolean
  /** `header` is that of the copy that the card shows. */
  onRestore: (header: string) => void
  onUpload: () => void
}

function ActiveDataCard(actions: SlotActions) {
  const { database } = useDatabaseContext()
  const { name, lastEdit } = useDataEntryBase(database.dbMeta)
  const accountId = useDataEntryBase(
    database.dbMeta,
    () => database.liveImport.accountId
  )
  const numChar = useDataManagerSize(database.chars)
  const numDiscs = useDataManagerSize(database.discs)
  const numWengines = useDataManagerSize(database.wengines)
  return (
    <DataCard
      index={database.dbIndex - 1}
      summary={{ name, lastEdit, numChar, numDiscs, numWengines, accountId }}
      {...actions}
    />
  )
}

function DataCard({
  index,
  summary,
  restoring,
  onRestore,
  onUpload,
}: SlotActions & {
  index: number
  summary: SlotSummary
}) {
  const {
    databases,
    database: mainDB,
    setDatabase,
    reloadDatabases,
  } = useDatabaseContext()
  const [reset, setReset] = useState(0)
  const pending = useRef<{
    database: typeof mainDB
    clearPreSync: boolean
  } | null>(null)
  const { name, lastEdit, numChar, numDiscs, numWengines, accountId } = summary
  const current = mainDB.dbIndex === index + 1
  const locked = useInventoryLocked(summary)
  const { t } = useTranslation('page_settings')
  const outdated = useOutdated()
  // A newer version may have saved the other slots in its own format.
  const canOpen = () => current || !isOutdated()
  const hasData = Boolean(numChar || numDiscs || numWengines)
  const canCopy = hasData && (current || !outdated)
  const copyToClipboard = () => {
    if (!canOpen()) return
    navigator.clipboard
      .writeText(JSON.stringify(databases[index].exportZOOD()))
      .then(() => alert('Copied database to clipboard.'))
      .catch(console.error)
  }
  const download = () => {
    if (canOpen()) downloadDatabase(databases[index])
  }

  const failed = () => {
    reloadDatabases?.()
    setReset((value) => value + 1)
    // The app already shows why an outdated tab doesn't save.
    if (!isOutdated()) alert(t('liveImport.failed'))
    return false
  }
  const save = async ({ clearPreSync = false } = {}) => {
    const database = databases[index]
    const onSaved = () => setDatabase(index, database)
    // Active edits are already durable in the live store.
    if (current) {
      onSaved()
      return true
    }
    // Consecutive edits share a sandbox. Only the latest can commit or
    // report failure, and it includes any deletion still being compressed.
    const edit = {
      database,
      clearPreSync:
        clearPreSync ||
        (pending.current?.database === database &&
          pending.current.clearPreSync),
    }
    pending.current = edit
    const saved = await database
      .toExtraLocalDB({ clearPreSync: edit.clearPreSync, onSaved })
      .catch(() => false)
    if (pending.current !== edit) return false
    pending.current = null
    return saved || failed()
  }
  const onDelete = () => {
    if (!window.confirm(t('DatabaseCard.confirmDelete', { name }))) return
    if (!mainDB.isCurrent()) return void failed()
    databases[index].clear()
    // Inactive databases use sandbox storage. Pre-sync copies stay on the origin.
    save({ clearPreSync: true })
  }
  function unlink() {
    if (!mainDB.isCurrent()) return void failed()
    const database = databases[index]
    if (database.liveImport.accountId !== accountId) return void failed()
    database.liveImport.unlink()
    save()
  }

  const downloadBackup = () => {
    const JSONStr = mainDB.liveImport.backupJSON()
    if (JSONStr) downloadJSON(`${name.trim()}_before-sync`, JSONStr)
  }

  const onSwap = () => {
    if (current || !mainDB.isCurrent()) return
    const database = databases[index]
    if (!database.swapStorage(mainDB)) return
    setDatabase(index, database)
  }

  const onAddDevData = async () => {
    if (!shouldShowDevComponents) return
    if (
      !window.confirm(t('DatabaseCard.confirmDevData', { count: 1000, name }))
    )
      return
    if (!canOpen()) return
    const database = databases[index]
    const { addDevData } = await import('@genshin-optimizer/zzz/db/devData')
    if (!mainDB.canEditInventory(database)) return
    const { discsAdded, wenginesAdded } = addDevData(database)
    if (!current && !(await save())) return
    alert(t('DatabaseCard.addedDevData', { discsAdded, wenginesAdded }))
  }

  return (
    <CardThemed
      sx={{
        height: '100%',
        boxShadow: current ? '0px 0px 0px 2px green inset' : undefined,
      }}
    >
      <CardContent
        sx={{
          display: 'flex',
          gap: 1,
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <TextFieldLazy
          key={reset}
          disabled={outdated}
          size="small"
          fullWidth
          value={name}
          sx={{ borderRadius: 1, px: 1, flexGrow: 1 }}
          onChange={(nextName) => {
            if (nextName === name) return
            if (!mainDB.isCurrent()) return void failed()
            if (databases[index].dbMeta.get().name === nextName) return
            databases[index].dbMeta.set({ name: nextName })
            save()
          }}
        />
        {!current && (
          <Button
            disabled={outdated}
            startIcon={<ImportExport />}
            onClick={onSwap}
            color="warning"
          >
            {t('DatabaseCard.button.swap')}
          </Button>
        )}
        <Chip
          color={current ? 'success' : 'secondary'}
          sx={{ alignSelf: 'center' }}
          label={
            current
              ? t('DatabaseCard.currentDB')
              : `${t('DatabaseCard.title')} ${index + 1}`
          }
        />
      </CardContent>
      <Divider />
      <CardContent>
        {accountId && (
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', mb: 1 }}
          >
            <Typography
              variant="body2"
              sx={{ overflowWrap: 'anywhere', flexGrow: 1 }}
            >
              {t('liveImport.linked', { account: accountId })}
            </Typography>
            <Button
              disabled={outdated}
              size="small"
              color="secondary"
              onClick={unlink}
            >
              {t('liveImport.unlink')}
            </Button>
          </Stack>
        )}
        {locked && (
          <Typography variant="body2" sx={{ mb: 1 }}>
            {t('ui:liveImport.lockedInventory')}
          </Typography>
        )}
        <Box
          sx={{
            display: 'flex',
            gap: 2,
          }}
        >
          <Box
            sx={{
              flexGrow: 1,
            }}
          >
            <Typography noWrap>
              <Trans t={t} i18nKey="count.chars" /> <strong>{numChar}</strong>
            </Typography>
            <Typography noWrap>
              <Trans t={t} i18nKey="count.discs" /> <strong>{numDiscs}</strong>
            </Typography>
            <Typography noWrap>
              <Trans t={t} i18nKey="count.wengines" />{' '}
              <strong>{numWengines}</strong>
            </Typography>
          </Box>
          <Box>
            <Grid container spacing={1} columns={{ xs: 2 }}>
              <Grid size={1}>
                <Button
                  fullWidth
                  disabled={!canCopy}
                  color="info"
                  onClick={copyToClipboard}
                  startIcon={<ContentPasteIcon />}
                >
                  <Trans t={t} i18nKey="DatabaseCard.button.copy" />
                </Button>
              </Grid>
              <Grid size={1}>
                <Button
                  disabled={locked || outdated}
                  fullWidth
                  component="span"
                  nativeButton={false}
                  color="info"
                  startIcon={<Upload />}
                  onClick={() => {
                    if (!isOutdated()) onUpload()
                  }}
                >
                  {t('DatabaseCard.button.upload')}
                </Button>
              </Grid>
              <Grid size={1}>
                <Button
                  fullWidth
                  disabled={!canCopy}
                  onClick={download}
                  startIcon={<Download />}
                >
                  {t('DatabaseCard.button.download')}
                </Button>
              </Grid>
              <Grid size={1}>
                <Button
                  fullWidth
                  disabled={!hasData || outdated}
                  color="error"
                  onClick={onDelete}
                  startIcon={<Delete />}
                >
                  {t('DatabaseCard.button.delete')}
                </Button>
              </Grid>
              {current && mainDB.liveImport.hasBackup && (
                <Grid size={2}>
                  <Button
                    fullWidth
                    disabled={outdated}
                    onClick={downloadBackup}
                    startIcon={<Download />}
                  >
                    {t('liveImport.downloadBackup')}
                  </Button>
                </Grid>
              )}
              {shouldShowDevComponents && (
                <Grid size={2}>
                  <Button
                    disabled={locked || outdated}
                    fullWidth
                    color="warning"
                    onClick={onAddDevData}
                  >
                    Add Dev Data
                  </Button>
                </Grid>
              )}
            </Grid>
            {!!lastEdit && (
              <Typography noWrap align="center" style={{ paddingTop: '1.5em' }}>
                <strong>{new Date(lastEdit).toLocaleString()}</strong>
              </Typography>
            )}
          </Box>
        </Box>
        <SlotCopyInfo
          slot={index + 1}
          name={name}
          disabled={restoring || outdated}
          locked={locked}
          onRestore={onRestore}
        />
      </CardContent>
    </CardThemed>
  )
}
