import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
import { AnvilIcon, iconInlineProps } from '@genshin-optimizer/common/svgicons'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { shorten } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  type AccountDataResult,
  type ImportResult,
  type ImportResultCounter,
  type IZenlessObjectDescription,
  isOutdated,
  prepareZOODPreview,
  replaceWith,
  type SquadImportResult,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import type { RejectReason } from '@genshin-optimizer/zzz/schema'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import CheckBox from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlank from '@mui/icons-material/CheckBoxOutlineBlank'
import DiscFullIcon from '@mui/icons-material/DiscFull'
import FileOpen from '@mui/icons-material/FileOpen'
import GroupsIcon from '@mui/icons-material/Groups'
import InventoryIcon from '@mui/icons-material/Inventory2'
import PersonIcon from '@mui/icons-material/Person'
import StorageIcon from '@mui/icons-material/Storage'
import TextSnippetIcon from '@mui/icons-material/TextSnippet'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import {
  Box,
  Button,
  CardContent,
  Divider,
  Grid,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  Fragment,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { replaceAfterCopying } from './SlotCopy'

function parseUpload(data: string): IZenlessObjectDescription | string {
  if (!data) return ''
  try {
    const file: IZenlessObjectDescription = JSON.parse(data)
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
  const pasteId = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [paste, setPaste] = useState('')
  const [parsed, setParsed] = useState<IZenlessObjectDescription | string>('')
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
      return prepareZOODPreview(database, parsed)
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
      <CardContent sx={{ py: 1 }}>{t('uploadCard.title')}</CardContent>
      <CardContent>
        <Grid container spacing={2} sx={{ mb: 1 }}>
          <Grid>
            <input
              ref={fileInput}
              hidden
              accept=".json"
              type="file"
              onChange={(e) => {
                readFile(e.target.files?.[0])
                e.target.value = '' // Allow selecting the same file again.
              }}
            />
            <Button
              onClick={() => fileInput.current?.click()}
              color="info"
              startIcon={<FileOpen />}
            >
              {t('uploadCard.buttons.open')}
            </Button>
          </Grid>
          <Grid sx={{ flexGrow: 1 }}>
            <CardThemed sx={{ px: 2, py: 1 }}>
              <Typography>
                {filename ? (
                  <TextSnippetIcon {...iconInlineProps} />
                ) : (
                  <ArrowBackIcon {...iconInlineProps} />
                )}{' '}
                {filename || t('uploadCard.hint')}
              </Typography>
            </CardThemed>
          </Grid>
        </Grid>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <UploadOption
            label={t('uploadCard.buttons.detectDups')}
            tooltip={t(
              ignoreDups
                ? 'uploadCard.tooltip.ignoreDup'
                : 'uploadCard.tooltip.detectDup'
            )}
            checked={!ignoreDups}
            disabled={!parsed}
            onClick={() => setIgnoreDups(!ignoreDups)}
          />
          <UploadOption
            label={t('uploadCard.buttons.delNotInImport')}
            tooltip={t(
              keepNotInImport
                ? 'uploadCard.tooltip.keepNotInImport'
                : ignoreDups
                  ? 'uploadCard.tooltip.delNotInImportIgnoreDup'
                  : 'uploadCard.tooltip.delNotInImport'
            )}
            checked={!keepNotInImport}
            disabled={!parsed}
            onClick={() => setKeepNotInImport(!keepNotInImport)}
          />
        </Box>
        <Typography
          component="label"
          htmlFor={pasteId}
          gutterBottom
          variant="caption"
        >
          {t('uploadCard.hintPaste')}
        </Typography>
        <Box
          component="textarea"
          id={pasteId}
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
        onClose={onClose}
      />
    </CardThemed>
  )
}

function UploadOption({
  label,
  tooltip,
  checked,
  disabled,
  onClick,
}: {
  label: string
  tooltip: string
  checked: boolean
  disabled: boolean
  onClick: () => void
}) {
  const descriptionId = useId()
  return (
    <Tooltip title={<Typography>{tooltip}</Typography>} placement="top" arrow>
      <Box sx={{ flexGrow: 1, flexBasis: '10em' }}>
        <Button
          fullWidth
          disabled={disabled}
          aria-pressed={checked}
          aria-describedby={descriptionId}
          color={checked ? 'success' : 'primary'}
          onClick={onClick}
          startIcon={checked ? <CheckBox /> : <CheckBoxOutlineBlank />}
        >
          {label}
        </Button>
        <span hidden id={descriptionId}>
          {tooltip}
        </span>
      </Box>
    </Tooltip>
  )
}

function ZOODUploadInfo({
  importResult: { source, discs, characters, wengines, squads, accountData },
  importedDatabase,
}: {
  importResult: ImportResult
  importedDatabase: ZzzDatabase
}) {
  const { t } = useTranslation('page_settings')
  return (
    <CardThemed sx={{ borderRadius: '12px' }}>
      <CardContent sx={{ py: 1 }}>
        <Typography>
          <StorageIcon {...iconInlineProps} /> {t('uploadCard.dbSource')}
          <strong> {source}</strong>
        </Typography>
      </CardContent>
      <Divider />
      <CardContent>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <MergeResult
            result={discs}
            dbTotal={importedDatabase.discs.size}
            type="discs"
          />
          <MergeResult
            result={wengines}
            dbTotal={importedDatabase.wengines.size}
            type="wengines"
          />
          <MergeResult
            result={characters}
            dbTotal={importedDatabase.chars.size}
            type="chars"
          />
          <SquadResult result={squads} dbTotal={importedDatabase.teams.size} />
          {accountData && (
            <AccountDataInfo
              result={accountData}
              numPulls={importedDatabase.pullHistory.get().pulls.length}
            />
          )}
        </Box>
      </CardContent>
    </CardThemed>
  )
}

const maxNameLength = 60
const fileListSx = {
  my: 1,
  pl: 3,
  maxHeight: '15em',
  overflowY: 'auto',
  overflowWrap: 'anywhere',
}

/** Lists why rows were rejected. Rows with the same reasons share a line. */
function Reasons({ reasons }: { reasons: RejectReason[][] }) {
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
      aria-label={t('uploadCard.rejected.reasons')}
      sx={fileListSx}
    >
      {lines.map(([key, { row, count }]) => (
        <Typography component="li" key={key}>
          {row.map((reason, i) => (
            <Fragment key={`${reason.field}:${i}`}>
              {i > 0 && ' · '}
              {t(`uploadCard.rejected.${reason.field}`, {
                slot: 'slotKey' in reason ? reason.slotKey : undefined,
              })}
              {/* Names come from the file, so they never go through t(). */}
              {reason.field !== 'row' && reason.field !== 'substats' && (
                <>
                  {' '}
                  {reason.value === undefined ? (
                    t('uploadCard.rejected.missing')
                  ) : (
                    <bdi>{shorten(reason.value, maxNameLength)}</bdi>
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

type SectionType = 'discs' | 'wengines' | 'chars' | 'squads'
const sectionIcons: Record<SectionType, ReactNode> = {
  discs: <DiscFullIcon {...iconInlineProps} />,
  wengines: <AnvilIcon {...iconInlineProps} />,
  chars: <PersonIcon {...iconInlineProps} />,
  squads: <GroupsIcon {...iconInlineProps} />,
}

/** One kind of record in the upload preview, with how many the file has. */
function PreviewSection({
  type,
  result,
  children,
}: {
  type: SectionType
  result: ImportResultCounter<unknown> | SquadImportResult
  children: ReactNode
}) {
  const { t } = useTranslation('page_settings')
  const titleId = useId()
  const total = result.import
  return (
    <CardThemed
      role="region"
      aria-labelledby={titleId}
      bgt="light"
      sx={{ borderRadius: '12px', flexGrow: 1, minWidth: 0 }}
    >
      <CardContent sx={{ py: 1 }}>
        <Typography id={titleId}>
          {sectionIcons[type]} {t(`count.${type}`)} {total}
        </Typography>
      </CardContent>
      <Divider />
      <CardContent>
        <CountRow label="new" count={result.new.length} total={total} />
        <CountRow
          label="unchanged"
          count={result.unchanged.length}
          total={total}
        />
        {children}
      </CardContent>
    </CardThemed>
  )
}

function CountRow({
  label,
  count,
  total,
  color,
}: {
  label: string
  count: number
  /** Only for counts of rows in the file. */
  total?: number
  color?: 'warning.main' | 'error.main'
}) {
  const { t } = useTranslation('page_settings')
  return (
    <Typography sx={{ color }}>
      {t(`count.${label}`)} <strong>{count}</strong>
      {total !== undefined && ` / ${total}`}
    </Typography>
  )
}

function MergedTotal({ before, after }: { before: number; after: number }) {
  const { t } = useTranslation('page_settings')
  return (
    <Typography>
      {t('count.dbTotal')} <strong>{before}</strong> -&gt;{' '}
      <strong>{after}</strong>
    </Typography>
  )
}

function MergeResult({
  result,
  dbTotal,
  type,
}: {
  result: ImportResultCounter<unknown>
  dbTotal: number
  type: 'discs' | 'wengines' | 'chars'
}) {
  const { t } = useTranslation('page_settings')
  const total = result.import
  // Agents take their values from the file, even lower ones, and always stay.
  const isAgents = type === 'chars'
  return (
    <PreviewSection type={type} result={result}>
      {isAgents ? (
        <CountRow label="updated" count={result.update.length} total={total} />
      ) : (
        <CountRow
          label="upgraded"
          count={result.upgraded.length}
          total={total}
        />
      )}
      {!!result.remove.length && (
        <CountRow
          label="removed"
          count={result.remove.length}
          color="warning.main"
        />
      )}
      {!!result.remove.length && !!result.invalid.length && (
        <Typography sx={{ color: 'warning.main' }}>
          {t(`uploadCard.rejected.removed.${type}`)}
        </Typography>
      )}
      {!!result.notInImport && (
        <CountRow
          label={isAgents ? 'notInImportKept' : 'notInImport'}
          count={result.notInImport}
        />
      )}
      <MergedTotal before={result.beforeMerge} after={dbTotal} />
      {!!result.invalid.length && (
        <div>
          <CountRow
            label="invalid"
            count={result.invalid.length}
            total={total}
            color="error.main"
          />
          <Reasons reasons={result.invalidReasons} />
          <Box
            component="textarea"
            aria-label={t('count.invalid')}
            sx={{
              width: '100%',
              fontFamily: 'monospace',
              minHeight: '10em',
              resize: 'vertical',
            }}
            value={JSON.stringify(
              result.invalid,
              (_key, value) =>
                typeof value === 'string'
                  ? shorten(value, maxNameLength)
                  : value,
              2
            )}
            disabled
          />
        </div>
      )}
    </PreviewSection>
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
  const omittedId = useId()
  const total = result.import
  function agents(label: string, keys: CharacterKey[], warn = true) {
    if (!keys.length) return null
    return (
      <Typography sx={{ color: warn ? 'warning.main' : undefined }}>
        {label}{' '}
        <strong>
          {keys.map((key) => t(`charNames_gen:${key}`)).join(', ')}
        </strong>
      </Typography>
    )
  }
  return (
    <PreviewSection type="squads" result={result}>
      <CountRow
        label="replaced"
        count={result.replaced.length}
        total={total}
        color={result.replaced.length ? 'warning.main' : undefined}
      />
      {!!result.kept.length && (
        <CountRow
          label="differentKept"
          count={result.kept.length}
          total={total}
        />
      )}
      {!!result.notInImport && (
        <CountRow label="notInImportKept" count={result.notInImport} />
      )}
      <MergedTotal before={result.beforeMerge} after={dbTotal} />
      {agents(t('uploadCard.replacedSquads'), result.replaced)}
      {agents(t('uploadCard.replacedNotes'), result.replacedNotes)}
      {agents(t('uploadCard.keepGearOn'), result.keepGearOn, false)}
      {agents(t('uploadCard.keepGearOff'), result.keepGearOff)}
      {!!result.omittedTeammates.length && (
        <div>
          <Typography id={omittedId} sx={{ color: 'warning.main' }}>
            {t('uploadCard.omittedTeammates')}
          </Typography>
          <Box component="ul" aria-labelledby={omittedId} sx={fileListSx}>
            {result.omittedTeammates.map(({ agent, teammates }) => (
              <Typography component="li" key={agent}>
                <strong>{t(`charNames_gen:${agent}`)}</strong>
                {': '}
                {teammates.map((name, i) => (
                  <Fragment key={name}>
                    {i > 0 && ', '}
                    {/* Names come from the file, so they never go through t(). */}
                    <bdi>{shorten(name, maxNameLength)}</bdi>
                  </Fragment>
                ))}
              </Typography>
            ))}
          </Box>
        </div>
      )}
    </PreviewSection>
  )
}

/** What a file from ZZZ-Fetcher has besides gear and Agents. */
function AccountDataInfo({
  result: { received, newPulls, pullsBefore, otherAccount },
  numPulls,
}: {
  result: AccountDataResult
  numPulls: number
}) {
  const { t } = useTranslation('page_settings')
  const titleId = useId()
  const { bangboo, items, channels, pullHistory } = received
  const counts = [
    ['bangboo', bangboo?.length],
    ['items', items?.length],
    ['channels', channels?.length],
  ] as const
  return (
    <CardThemed
      role="region"
      aria-labelledby={titleId}
      bgt="light"
      sx={{ borderRadius: '12px', flexGrow: 1, minWidth: 0 }}
    >
      <CardContent sx={{ py: 1 }}>
        <Typography id={titleId}>
          <InventoryIcon {...iconInlineProps} />{' '}
          {t('uploadCard.accountData.title')}
        </Typography>
      </CardContent>
      <Divider />
      <CardContent>
        {counts.map(
          ([key, count]) =>
            count !== undefined && (
              <Typography key={key}>
                {t(`count.${key}`)} <strong>{count}</strong>
              </Typography>
            )
        )}
        {pullHistory && (
          <>
            <Typography>
              {t('count.pulls')} <strong>{pullHistory.pulls.length}</strong>
            </Typography>
            <CountRow
              label="new"
              count={newPulls}
              total={pullHistory.pulls.length}
            />
            <MergedTotal before={pullsBefore} after={numPulls} />
          </>
        )}
        {otherAccount && (
          <Typography sx={{ color: 'warning.main' }}>
            {t('uploadCard.accountData.otherAccount')}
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
  onClose,
}: {
  index: number
  importedDatabase?: ZzzDatabase
  parsed: IZenlessObjectDescription | string
  keepNotInImport: boolean
  ignoreDups: boolean
  onClose: () => void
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
    onClose()
  }, [locked, onClose, status])
  // Report once the reloaded database and its preview are on screen.
  useEffect(() => {
    if (status !== 'refused') return
    setStatus('idle')
    if (isOutdated()) return
    // The save can notice Live Import before this page hears of it.
    if (locked || (accountId && active.liveImportEnabled())) {
      onClose()
      alert(t('uploadCard.error.liveImport'))
    } else alert(t('uploadCard.error.databaseChanged'))
  }, [accountId, active, locked, onClose, status, t])
  async function replaceDB() {
    if (!importedDatabase) return
    const controller = new AbortController()
    const { signal } = controller
    const upload: PendingUpload = { controller }
    pending.current = upload
    let refused = false
    setStatus('saving')
    try {
      const saved = await replaceAfterCopying(
        (options) =>
          replaceWith(database, importedDatabase, active, {
            signal,
            ...options,
          }),
        t('DatabaseCard.copy.confirmWithoutCopy', {
          name: database.dbMeta.get().name,
        })
      )
      if (saved) {
        setDatabase(index, importedDatabase)
        onClose()
      } else refused = saved === false
    } catch {
      refused = signal.aborted || isOutdated()
      if (!refused) alert(t('liveImport.failed'))
    }
    if (refused && !upload.endedBy) {
      // The save can notice another tab's change before its storage event.
      if (!signal.aborted && !active.isCurrent()) reloadDatabases()
      setStatus('refused')
      return
    }
    setStatus('idle')
    // The dialog has already closed.
    if (refused && upload.endedBy === 'liveImport')
      alert(t('uploadCard.error.liveImport'))
  }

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
          {t('uploadCard.replaceDatabase')}
        </Button>
      </CardContent>
    </>
  )
}
