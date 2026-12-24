import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
import { iconInlineProps } from '@genshin-optimizer/common/svgicons'
import { CardThemed } from '@genshin-optimizer/common/ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type {
  ImportResult,
  ImportResultCounter,
  IZZZDatabase,
  SquadImportResult,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import type { RejectReason } from '@genshin-optimizer/zzz/zood'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import CheckBox from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlank from '@mui/icons-material/CheckBoxOutlineBlank'
import FileOpen from '@mui/icons-material/FileOpen'
import TextSnippetIcon from '@mui/icons-material/TextSnippet'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import {
  Box,
  Button,
  CardContent,
  Divider,
  Grid,
  styled,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Trans, useTranslation } from 'react-i18next'

const InvisInput = styled('input')({ display: 'none' })

function parseUpload(data: string): IZZZDatabase | string {
  if (!data) return ''
  try {
    const file: IZZZDatabase = JSON.parse(data)
    if (!file || typeof file !== 'object') return 'uploadCard.error.jsonParse'
    if (file.format !== 'ZOOD' && file.format !== 'ZOD')
      return 'uploadCard.error.unknown'
    return file
  } catch {
    return 'uploadCard.error.jsonParse'
  }
}

export function UploadCard({
  index,
  onClose,
}: {
  index: number
  onClose: () => void
}) {
  const { databases } = useDatabaseContext()
  const database = databases[index]
  const { t } = useTranslation('page_settings')
  const [paste, setPaste] = useState('')
  const [parsed, setParsed] = useState<IZZZDatabase | string>('')
  const [filename, setFilename] = useState('')
  const pendingFile = useRef<FileReader | null>(null)
  const [keepNotInImport, setKeepNotInImport] = useState(false)
  const [ignoreDups, setIgnoreDups] = useState(false)
  useEffect(() => () => pendingFile.current?.abort(), [])
  useEffect(() => {
    if (!paste) return
    const timer = window.setTimeout(() => setParsed(parseUpload(paste)), 200)
    return () => window.clearTimeout(timer)
  }, [paste])
  const prepared = useMemo(() => {
    if (typeof parsed === 'string') return parsed
    try {
      return database.prepareZOODPreview(parsed)
    } catch {
      return 'uploadCard.error.unknown'
    }
  }, [parsed, database])
  const { preview, errorMsg } = useMemo(() => {
    if (typeof prepared === 'string') return { errorMsg: prepared }
    try {
      return {
        preview: prepared(keepNotInImport, ignoreDups),
      }
    } catch {
      return { errorMsg: 'uploadCard.error.unknown' }
    }
  }, [prepared, keepNotInImport, ignoreDups])
  const reset = () => {
    setParsed('')
    setPaste('')
    setFilename('')
    onClose()
  }
  const readFile = (file?: File) => {
    if (!file) return
    // A previous preview must not remain confirmable under the new filename.
    pendingFile.current?.abort()
    setParsed('')
    setPaste('')
    setFilename(file.name)
    const reader = new FileReader()
    pendingFile.current = reader
    reader.onload = () => {
      pendingFile.current = null
      setParsed(parseUpload(reader.result as string))
    }
    reader.onerror = () => {
      pendingFile.current = null
      setParsed('uploadCard.error.unknown')
    }
    reader.readAsText(file)
  }

  return (
    <CardThemed
      bgt="light"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        readFile(e.dataTransfer.files[0])
      }}
      sx={{ height: '100%' }}
    >
      <CardContent sx={{ py: 1 }}>
        <Trans t={t} i18nKey="uploadCard.title" />
      </CardContent>
      <CardContent>
        <Grid container spacing={2} sx={{ mb: 1 }}>
          <Grid>
            <label htmlFor="icon-button-file">
              <InvisInput
                accept=".json"
                id="icon-button-file"
                type="file"
                onChange={(e) => {
                  readFile(e.target.files?.[0])
                  e.target.value = '' // Allow selecting the same file again.
                }}
              />
              <Button
                component="span"
                nativeButton={false}
                color="info"
                startIcon={<FileOpen />}
              >
                {t('uploadCard.buttons.open')}
              </Button>
            </label>
          </Grid>
          <Grid
            sx={{
              flexGrow: 1,
            }}
          >
            <CardThemed sx={{ px: 2, py: 1 }}>
              <Typography>
                {filename ? (
                  <span>
                    <TextSnippetIcon {...iconInlineProps} /> {filename}
                  </span>
                ) : (
                  <span>
                    <ArrowBackIcon {...iconInlineProps} />{' '}
                    <Trans t={t} i18nKey="uploadCard.hint" />
                  </span>
                )}
              </Typography>
            </CardThemed>
          </Grid>
        </Grid>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <Tooltip
            title={
              <Typography>
                {ignoreDups
                  ? t('uploadCard.tooltip.ignoreDup')
                  : t('uploadCard.tooltip.detectDup')}
              </Typography>
            }
            placement="top"
            arrow
          >
            <Box sx={{ flexGrow: 1, flexBasis: '10em' }}>
              <Button
                fullWidth
                disabled={!parsed}
                color={ignoreDups ? 'primary' : 'success'}
                onClick={() => setIgnoreDups(!ignoreDups)}
                startIcon={ignoreDups ? <CheckBoxOutlineBlank /> : <CheckBox />}
              >
                {t('uploadCard.buttons.detectDups')}
              </Button>
            </Box>
          </Tooltip>
          <Tooltip
            title={
              <Typography>
                {keepNotInImport
                  ? t('uploadCard.tooltip.keepNotInImport')
                  : ignoreDups
                    ? t('uploadCard.tooltip.delNotInImportIgnoreDup')
                    : t('uploadCard.tooltip.delNotInImport')}
              </Typography>
            }
            placement="top"
            arrow
          >
            <Box sx={{ flexGrow: 1, flexBasis: '10em' }}>
              <Button
                fullWidth
                disabled={!parsed}
                color={keepNotInImport ? 'primary' : 'success'}
                onClick={() => setKeepNotInImport(!keepNotInImport)}
                startIcon={
                  keepNotInImport ? <CheckBoxOutlineBlank /> : <CheckBox />
                }
              >
                {t('uploadCard.buttons.delNotInImport')}
              </Button>
            </Box>
          </Tooltip>
        </Box>
        <Typography gutterBottom variant="caption">
          <Trans t={t} i18nKey="uploadCard.hintPaste" />
        </Typography>
        <Box
          component="textarea"
          sx={{
            width: '100%',
            fontFamily: 'monospace',
            minHeight: '10em',
            mb: 2,
            resize: 'vertical',
          }}
          value={paste}
          onChange={(e) => {
            pendingFile.current?.abort()
            setFilename('')
            setPaste(e.target.value)
            // Withdraw the previous preview immediately while typing.
            setParsed('')
          }}
        />
        {preview ? <ZOODUploadInfo {...preview} /> : errorMsg && t(errorMsg)}
      </CardContent>
      <ZOUploadAction
        index={index}
        importedDatabase={preview?.importedDatabase}
        parsed={parsed}
        keepNotInImport={keepNotInImport}
        ignoreDups={ignoreDups}
        reset={reset}
      />
    </CardThemed>
  )
}

function ZOODUploadInfo({
  importResult: { source, discs, characters, wengines, squads },
  importedDatabase,
}: {
  importResult: ImportResult
  importedDatabase: ZzzDatabase
}) {
  const { t } = useTranslation('page_settings')
  return (
    <CardThemed>
      <CardContent sx={{ py: 1 }}>
        <Typography>
          <Trans t={t} i18nKey="uploadCard.dbSource" />
          <strong> {source}</strong>
        </Typography>
      </CardContent>
      <Divider />
      <CardContent>
        <Grid container spacing={2}>
          <Grid container spacing={2}>
            <Grid
              sx={{
                flexGrow: 1,
              }}
            >
              <MergeResult
                result={discs}
                dbTotal={importedDatabase.discs.size}
                type="discs"
              />
            </Grid>
            <Grid
              sx={{
                flexGrow: 1,
              }}
            >
              <MergeResult
                result={wengines}
                dbTotal={importedDatabase.wengines.size}
                type="wengines"
              />
            </Grid>
            <Grid
              sx={{
                flexGrow: 1,
              }}
            >
              <MergeResult
                result={characters}
                dbTotal={importedDatabase.chars.size}
                type="chars"
              />
            </Grid>
            <Grid
              sx={{
                flexGrow: 1,
              }}
            >
              <SquadResult
                result={squads}
                dbTotal={importedDatabase.teams.size}
              />
            </Grid>
          </Grid>
        </Grid>
      </CardContent>
    </CardThemed>
  )
}

const maxNameLength = 60
function shorten(name: string) {
  // Count characters, so an emoji is never cut in half.
  const start = Array.from(name.slice(0, 2 * maxNameLength + 2))
  return start.length > maxNameLength
    ? `${start.slice(0, maxNameLength).join('')}…`
    : name
}

/** Lists why rows were rejected. Rows with the same reasons share a line. */
function Reasons({
  reasons,
  ...labels
}: {
  reasons: RejectReason[][]
  'aria-label': string
}) {
  const { t } = useTranslation('page_settings')
  const lines = useMemo(() => {
    const lines = new Map<string, { row: RejectReason[]; count: number }>()
    for (const row of reasons) {
      const key = JSON.stringify(row)
      const line = lines.get(key)
      if (line) line.count++
      else lines.set(key, { row, count: 1 })
    }
    return [...lines]
  }, [reasons])
  return (
    <Box
      component="ul"
      {...labels}
      sx={{
        my: 1,
        pl: 3,
        maxHeight: '15em',
        overflowY: 'auto',
        overflowWrap: 'anywhere',
      }}
    >
      {lines.map(([key, { row, count }]) => (
        <Typography component="li" key={key}>
          {row.map((reason, i) => (
            <Fragment key={reason.field}>
              {i > 0 && ' · '}
              {t(`uploadCard.rejected.${reason.field}`, {
                slot: 'slotKey' in reason ? reason.slotKey : undefined,
              })}
              {/* Names come from the file, so they never go through t(). */}
              {reason.field !== 'row' && (
                <>
                  {' '}
                  {reason.value === undefined ? (
                    t('uploadCard.rejected.missing')
                  ) : (
                    <bdi>{shorten(reason.value)}</bdi>
                  )}
                </>
              )}
            </Fragment>
          ))}
          {count > 1 && (
            <>
              {' × '}
              <strong>{count}</strong>
            </>
          )}
        </Typography>
      ))}
    </Box>
  )
}

function MergeResult({
  result,
  dbTotal,
  type,
}: {
  result: ImportResultCounter<any>
  dbTotal: number
  type: string
}) {
  const { t } = useTranslation('page_settings')
  const total = result.import
  // Agents take their values from the file, even lower ones, and always stay.
  const isAgents = type === 'chars'
  return (
    <CardThemed bgt="light">
      <CardContent sx={{ py: 1 }}>
        <Typography>
          <Trans t={t} i18nKey={`count.${type}`} /> {total}
        </Typography>
      </CardContent>
      <Divider />
      <CardContent>
        {'new' in result && (
          <Typography>
            <Trans t={t} i18nKey="count.new" />{' '}
            <strong>{result.new.length}</strong> / {total}
          </Typography>
        )}
        {'unchanged' in result && (
          <Typography>
            <Trans t={t} i18nKey="count.unchanged" />{' '}
            <strong>{result.unchanged.length}</strong> / {total}
          </Typography>
        )}
        {isAgents && (
          <Typography>
            <Trans t={t} i18nKey="count.updated" />{' '}
            <strong>{result.update.length}</strong> / {total}
          </Typography>
        )}
        {!isAgents && 'upgraded' in result && (
          <Typography>
            <Trans t={t} i18nKey="count.upgraded" />{' '}
            <strong>{result.upgraded.length}</strong> / {total}
          </Typography>
        )}
        {'remove' in result && !!result.remove.length && (
          <Typography
            sx={{
              color: 'warning.main',
            }}
          >
            <Trans t={t} i18nKey="count.removed" />{' '}
            <strong>{result.remove.length}</strong>
          </Typography>
        )}
        {!!result.remove.length && !!result.invalid.length && (
          <Typography sx={{ color: 'warning.main' }}>
            {t(`uploadCard.rejected.removed.${type}`)}
          </Typography>
        )}
        {'notInImport' in result && !!result.notInImport && (
          <Typography>
            <Trans
              t={t}
              i18nKey={isAgents ? 'count.notInImportKept' : 'count.notInImport'}
            />{' '}
            <strong>{result.notInImport}</strong>
          </Typography>
        )}
        <Typography>
          <Trans t={t} i18nKey="count.dbTotal" />{' '}
          <strong>{result.beforeMerge}</strong> -&gt; <strong>{dbTotal}</strong>
        </Typography>
        {'invalid' in result && !!result.invalid?.length && (
          <div>
            <Typography
              sx={{
                color: 'error.main',
              }}
            >
              <Trans t={t} i18nKey="count.invalid" />{' '}
              <strong>{result.invalid.length}</strong> / {total}
            </Typography>
            <Reasons
              reasons={result.invalidReasons}
              aria-label={t('uploadCard.rejected.reasons')}
            />
            <Box
              component="textarea"
              sx={{
                width: '100%',
                fontFamily: 'monospace',
                minHeight: '10em',
                resize: 'vertical',
              }}
              value={JSON.stringify(
                result.invalid,
                (_key, value) =>
                  typeof value === 'string' ? shorten(value) : value,
                2
              )}
              disabled
            />
          </div>
        )}
      </CardContent>
    </CardThemed>
  )
}

function SquadResult({
  result,
  dbTotal,
}: {
  result: SquadImportResult
  dbTotal: number
}) {
  const { t } = useTranslation(['page_settings', 'charNames_gen'])
  const total = result.import
  const names = (keys: CharacterKey[]) =>
    keys.map((key) => t(`charNames_gen:${key}`)).join(', ')
  return (
    <CardThemed bgt="light">
      <CardContent sx={{ py: 1 }}>
        <Typography>
          {t('count.squads')} {total}
        </Typography>
      </CardContent>
      <Divider />
      <CardContent>
        <Typography>
          {t('count.new')} <strong>{result.new.length}</strong> / {total}
        </Typography>
        <Typography>
          {t('count.unchanged')} <strong>{result.unchanged.length}</strong> /{' '}
          {total}
        </Typography>
        <Typography
          sx={{ color: result.replaced.length ? 'warning.main' : undefined }}
        >
          {t('count.replaced')} <strong>{result.replaced.length}</strong> /{' '}
          {total}
        </Typography>
        {!!result.kept.length && (
          <Typography>
            {t('count.differentKept')} <strong>{result.kept.length}</strong> /{' '}
            {total}
          </Typography>
        )}
        {!!result.notInImport && (
          <Typography>
            {t('count.notInImportKept')} <strong>{result.notInImport}</strong>
          </Typography>
        )}
        <Typography>
          {t('count.dbTotal')} <strong>{result.beforeMerge}</strong> -&gt;{' '}
          <strong>{dbTotal}</strong>
        </Typography>
        {!!result.replaced.length && (
          <Typography sx={{ color: 'warning.main' }}>
            {t('uploadCard.replacedSquads')}{' '}
            <strong>{names(result.replaced)}</strong>
          </Typography>
        )}
        {!!result.replacedNotes.length && (
          <Typography sx={{ color: 'warning.main' }}>
            {t('uploadCard.replacedNotes')}{' '}
            <strong>{names(result.replacedNotes)}</strong>
          </Typography>
        )}
      </CardContent>
    </CardThemed>
  )
}

type PendingUpload = {
  controller: AbortController
  /** Unset if the save is refused because a saved database changed. */
  endedBy?: 'user' | 'liveImport'
}

function ZOUploadAction({
  index,
  importedDatabase,
  parsed,
  keepNotInImport,
  ignoreDups,
  reset,
}: {
  index: number
  importedDatabase?: ZzzDatabase
  parsed: IZZZDatabase | string
  keepNotInImport: boolean
  ignoreDups: boolean
  reset: () => void
}) {
  const {
    databases,
    setDatabase,
    reloadDatabases,
    database: active,
  } = useDatabaseContext()
  const database = databases[index]
  const { t } = useTranslation('page_settings')
  const accountId = useDataEntryBase(
    database.dbMeta,
    () => database.liveImport.accountId
  )
  const locked = useInventoryLocked({ accountId })
  const [status, setStatus] = useState<'idle' | 'saving' | 'refused'>('idle')
  const pending = useRef<PendingUpload | null>(null)
  // A layout effect, so this runs before the button for a new preview can be
  // clicked. A passive one can run after the click and abort that upload.
  useLayoutEffect(
    () => () => pending.current?.controller.abort(),
    [importedDatabase]
  )
  // Only the user changes these or closes the dialog. A new preview without
  // such a change means that the database was reloaded.
  useLayoutEffect(
    () => () => {
      if (pending.current) pending.current.endedBy ??= 'user'
    },
    [parsed, keepNotInImport, ignoreDups]
  )
  useLayoutEffect(() => {
    if (!locked || status === 'refused') return
    if (pending.current) pending.current.endedBy ??= 'liveImport'
    reset()
  }, [locked, reset, status])
  // Report once the reloaded database and its preview are on screen.
  useEffect(() => {
    if (status !== 'refused') return
    setStatus('idle')
    // The save can notice Live Import before this page hears of it.
    if (locked || (accountId && active.liveImportEnabled())) {
      reset()
      alert(t('uploadCard.error.liveImport'))
    } else alert(t('uploadCard.error.databaseChanged'))
  }, [accountId, active, locked, reset, status, t])
  const replaceDB = useCallback(async () => {
    if (!importedDatabase) return
    const controller = new AbortController()
    const { signal } = controller
    const upload: PendingUpload = { controller }
    pending.current = upload
    let refused = false
    setStatus('saving')
    try {
      if (await database.replaceWith(importedDatabase, active, signal)) {
        setDatabase(index, importedDatabase)
        reset()
      } else refused = true
    } catch {
      refused = signal.aborted
      if (!refused) alert(t('liveImport.failed'))
    }
    if (refused && !upload.endedBy) {
      // The save can notice another tab's change before its storage event.
      if (!signal.aborted && !active.isCurrent()) reloadDatabases?.()
      setStatus('refused')
      return
    }
    setStatus('idle')
    // The dialog has already closed.
    if (refused && upload.endedBy === 'liveImport')
      alert(t('uploadCard.error.liveImport'))
  }, [
    active,
    database,
    index,
    importedDatabase,
    reloadDatabases,
    reset,
    setDatabase,
    t,
  ])

  return (
    <>
      <Divider />
      <CardContent sx={{ py: 1 }}>
        <Button
          color={importedDatabase ? 'success' : 'error'}
          disabled={!importedDatabase || status !== 'idle'}
          onClick={replaceDB}
          startIcon={<UploadFileIcon />}
        >
          <Trans t={t} i18nKey="uploadCard.replaceDatabase" />
        </Button>
      </CardContent>
    </>
  )
}
