import {
  CopyNotSavedError,
  CopyUnreadableError,
  deleteData,
  deleteSlotCopy,
  isOutdated,
  isUntouched,
  openCopy,
  parseSlotCopyHeader,
  replaceWith,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useSlotCopyHeader,
} from '@genshin-optimizer/zzz/db-ui'
import Delete from '@mui/icons-material/Delete'
import RestoreIcon from '@mui/icons-material/Restore'
import { Box, Button, Stack, Typography } from '@mui/material'
import { type RefObject, useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Replaces a database, which saves a copy of it first. If only the copy can't
 * be saved, asks whether to go on without one. Undefined if the player doesn't.
 */
export async function replaceAfterCopying<T>(
  replace: (options: { withoutCopy: boolean }) => Promise<T>,
  question: string
) {
  try {
    return await replace({ withoutCopy: false })
  } catch (error) {
    if (!(error instanceof CopyNotSavedError)) throw error
    if (!window.confirm(question)) return undefined
    return replace({ withoutCopy: true })
  }
}

type SlotChange = 'restore' | 'delete'
/**
 * The last edit of each inactive slot that is still being saved. False if it
 * fails, which its card reports.
 */
export type PendingEdits = Map<number, Promise<boolean>>

/**
 * Restores a slot from its copy, or deletes what it holds. Use it above the
 * database cards, which remount when another tab swaps the slots.
 */
export function useSlotChanges(edits: RefObject<PendingEdits>) {
  const {
    databases,
    database: active,
    setDatabase,
    reloadDatabases,
  } = useDatabaseContext()
  const { t } = useTranslation('page_settings')
  const [state, setState] = useState<{
    index: number
    change: SlotChange
    status: 'saving' | 'refused'
  }>()
  // Report once the reloaded databases are on screen.
  useEffect(() => {
    if (state?.status !== 'refused') return
    setState(undefined)
    // The app already shows why an outdated tab doesn't save.
    if (isOutdated()) return
    if (state.change === 'delete') {
      alert(t('DatabaseCard.deleteChanged'))
      return
    }
    const managed =
      databases[state.index].liveImport.accountId && active.liveImportEnabled()
    alert(
      t(managed ? 'DatabaseCard.copy.liveImport' : 'DatabaseCard.copy.changed')
    )
  }, [state, databases, active, t])
  /**
   * Shows the database that `save` returns. False if it was refused, and
   * undefined if the player doesn't want to go on.
   */
  const run = async (
    index: number,
    change: SlotChange,
    save: () => Promise<ZzzDatabase | false | undefined>
  ) => {
    setState({ index, change, status: 'saving' })
    // Edits that this tab finishes later would look like those of another tab.
    if ((await Promise.all(edits.current.values())).includes(false)) {
      setState(undefined)
      return
    }
    try {
      const next = await save()
      if (next) setDatabase(index, next)
      if (next !== false) {
        setState(undefined)
        return
      }
    } catch (error) {
      if (!isOutdated()) {
        setState(undefined)
        alert(
          t(
            error instanceof CopyUnreadableError
              ? 'DatabaseCard.copy.unreadable'
              : 'liveImport.failed'
          )
        )
        return
      }
    }
    // The save can notice another tab's change before its storage event.
    if (!active.isCurrent()) reloadDatabases?.()
    setState({ index, change, status: 'refused' })
  }
  /** `header` is that of the copy on the card. */
  const onRestore = (index: number, header: string) => {
    if (isOutdated()) return
    const database = databases[index]
    const { name } = database.dbMeta.get()
    const { accountId } = database.liveImport
    const question = [
      t(
        isUntouched(database)
          ? 'DatabaseCard.copy.confirmRestoreEmpty'
          : 'DatabaseCard.copy.confirmRestore',
        { name }
      ),
      accountId && t('DatabaseCard.copy.confirmUnlink', { account: accountId }),
    ]
    if (!window.confirm(question.filter(Boolean).join(' '))) return
    run(index, 'restore', async () => {
      const next = await openCopy(database, header)
      if (!next) return false
      const saved = await replaceAfterCopying(
        (options) => replaceWith(database, next, active, options),
        t('DatabaseCard.copy.confirmWithoutCopy', { name })
      )
      return saved && next
    })
  }
  const onDelete = (index: number) => {
    if (isOutdated()) return
    const database = databases[index]
    const { name } = database.dbMeta.get()
    const question = t(
      isUntouched(database)
        ? 'DatabaseCard.confirmDeleteEmpty'
        : 'DatabaseCard.confirmDelete',
      { name }
    )
    if (!window.confirm(question)) return
    run(index, 'delete', () =>
      replaceAfterCopying(
        (options) => deleteData(database, active, options),
        t('DatabaseCard.confirmDeleteWithoutCopy', { name })
      )
    )
  }
  return { saving: !!state, onRestore, onDelete }
}

export function SlotCopyInfo({
  slot,
  name,
  disabled,
  locked,
  onRestore,
}: {
  slot: number
  /** Of the database in the slot. */
  name: string
  disabled: boolean
  /** Live Import manages the slot. */
  locked: boolean
  onRestore: (header: string) => void
}) {
  const { t } = useTranslation('page_settings')
  const header = useSlotCopyHeader(slot)
  const reasonId = useId()
  if (header === undefined) return null
  const summary = parseSlotCopyHeader(header)
  const onDelete = () => {
    if (!window.confirm(t('DatabaseCard.copy.confirmDelete', { name }))) return
    if (!deleteSlotCopy(slot, header) && !isOutdated())
      alert(t('DatabaseCard.copy.changed'))
  }
  return (
    <Box
      role="group"
      aria-label={t('DatabaseCard.copy.title')}
      sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}
    >
      <Box>
        <Typography>
          {t('DatabaseCard.copy.title')}
          {summary && (
            <>
              {' · '}
              <strong>{new Date(summary.date).toLocaleString()}</strong>
            </>
          )}
        </Typography>
        <Typography variant="body2">{t('DatabaseCard.copy.origin')}</Typography>
        {summary && (
          <Typography variant="body2">
            {t('count.chars')} <strong>{summary.numChar}</strong>
            {' · '}
            {t('count.discs')} <strong>{summary.numDiscs}</strong>
            {' · '}
            {t('count.wengines')} <strong>{summary.numWengines}</strong>
          </Typography>
        )}
      </Box>
      {locked && (
        <Typography variant="body2" id={reasonId}>
          {t('DatabaseCard.copy.locked')}
        </Typography>
      )}
      <Stack direction="row" spacing={1}>
        <Button
          size="small"
          color="warning"
          disabled={disabled || locked}
          aria-describedby={locked ? reasonId : undefined}
          startIcon={<RestoreIcon />}
          onClick={() => onRestore(header)}
        >
          {t('DatabaseCard.copy.restore')}
        </Button>
        <Button
          size="small"
          color="error"
          disabled={disabled}
          startIcon={<Delete />}
          onClick={onDelete}
        >
          {t('DatabaseCard.copy.delete')}
        </Button>
      </Stack>
    </Box>
  )
}
