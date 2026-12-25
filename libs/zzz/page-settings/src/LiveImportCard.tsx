import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { shorten } from '@genshin-optimizer/common/util'
import type {
  LiveImportChoices,
  LiveImportMatch,
  LiveImportPreview,
  LiveSnapshot,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  isLocalLiveImportOrigin,
  type ReviewError,
  reviewError,
  useDatabaseContext,
  useLiveImport,
} from '@genshin-optimizer/zzz/db-ui'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import {
  Button,
  CardContent,
  FormControlLabel,
  Link,
  Stack,
  Switch,
  Typography,
} from '@mui/material'
import type { TFunction } from 'i18next'
import { useEffect, useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { GearMatches } from './GearMatches'

const FETCHER_REPO_URL = 'https://github.com/hiranaka99/ZZZ-Fetcher'

export function LiveImportCard() {
  const { t } = useTranslation('page_settings')
  const {
    enabled,
    setEnabled,
    status,
    activeOrigin,
    snapshot,
    linkedSlot,
    liveAccountId,
    problem,
    unknownItems,
  } = useLiveImport()
  const accountId = snapshot?.account.id ?? liveAccountId
  const { database } = useDatabaseContext()
  const { name } = useDataEntryBase(database.dbMeta)
  return (
    <CardThemed bgt="light">
      <CardContent>
        <FormControlLabel
          label={t('liveImport.title')}
          control={
            <Switch
              checked={enabled}
              disabled={status === 'unsupported' || status === 'outdatedTab'}
              onChange={(event) => setEnabled(event.target.checked)}
            />
          }
        />
        <Typography role="status" variant="body2" color="text.secondary">
          {linkedSlot
            ? t('liveImport.switchSlot', { slot: linkedSlot })
            : status === 'standby' && activeOrigin
              ? t('liveImport.otherTab', { origin: activeOrigin })
              : status === 'disconnected' &&
                  !isLocalLiveImportOrigin(window.origin)
                ? // ZZZ-Fetcher refuses sites it was not told about.
                  t('liveImport.disconnectedSite', { origin: window.origin })
                : unknownItems
                  ? unknownMessage(t, unknownItems)
                  : t(`liveImport.${problem ?? status}`)}
        </Typography>
        {/* Outside the status line so it stays put and is not re-announced. */}
        <Link
          href={FETCHER_REPO_URL}
          target="_blank"
          rel="noreferrer"
          variant="body2"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
        >
          {t('liveImport.getFetcher')}
          <OpenInNewIcon fontSize="inherit" />
        </Link>
        {accountId && (
          <Stack spacing={1} sx={{ mt: 1, overflowWrap: 'anywhere' }}>
            <Typography variant="subtitle1">
              {t('liveImport.verified', { account: accountId })}{' '}
              {status !== 'paused' && (
                <>→ {t('liveImport.slot', { slot: database.dbIndex, name })}</>
              )}
            </Typography>
            {status === 'reviewRequired' && snapshot && (
              <Review
                key={`${database.dbIndex}:${snapshot.account.id}`}
                snapshot={snapshot}
                database={database}
              />
            )}
          </Stack>
        )}
      </CardContent>
    </CardThemed>
  )
}

// The app has no names for these, so split their keys into words.
function words(key: string) {
  return key
    .replace(/(\p{Ll}|\d)(?=\p{Lu})|(\p{L})(?=\d)/gu, '$& ')
    .replace(/(\p{Lu})(?=\p{Lu}\p{Ll})/gu, '$& ')
}
// Another program sends these keys, so limit what they can fill.
const maxNames = 5
const maxNameLength = 40
function unknownMessage(t: TFunction<'page_settings'>, keys: string[]) {
  const names = keys
    .slice(0, maxNames)
    .map((key) => shorten(words(key), maxNameLength))
    .join(', ')
  const more = keys.length - maxNames
  // The app also looks for placeholders and other texts in inserted values.
  const interpolation = { skipOnVariables: true }
  return more > 0
    ? t('liveImport.manyUnknownItems', { names, more, interpolation })
    : t('liveImport.unknownItems', { names, interpolation })
}

function Review({
  snapshot,
  database,
}: {
  snapshot: LiveSnapshot
  database: ZzzDatabase
}) {
  const { t } = useTranslation('page_settings')
  const { confirm } = useLiveImport()
  const [pending, setPending] = useState<{
    snapshot: LiveSnapshot
    database: ZzzDatabase
    review: LiveImportPreview
    choices: LiveImportChoices
  }>()
  const [error, setError] = useState<{
    kind: ReviewError
    snapshot: LiveSnapshot
  }>()
  const [mirror, setMirror] = useState(true)
  const current =
    pending?.snapshot === snapshot && pending.database === database
  useEffect(() => () => database.liveImport.cancel(), [database, snapshot])
  function start(choices: LiveImportChoices = {}) {
    const plan = database.liveImport.preview(snapshot, choices)
    if (typeof plan === 'string') {
      cancel()
      return setError({ kind: reviewError(plan), snapshot })
    }
    setError(undefined)
    setPending({ snapshot, database, review: plan, choices })
  }
  function cancel() {
    database.liveImport.cancel()
    setPending(undefined)
  }
  function link(review: LiveImportPreview) {
    const result = confirm(review)
    if (result !== 'applied') {
      cancel()
      setError({ kind: result, snapshot })
    }
  }
  function sync() {
    const plan = database.liveImport.preview(
      snapshot,
      mirror ? 'mirror' : 'auto'
    )
    if (typeof plan === 'string') {
      cancel()
      setError({ kind: reviewError(plan), snapshot })
      return
    }
    link(plan)
  }
  function errorMessage() {
    if (!error) return pending && t('liveImport.changed')
    if (error.kind !== 'unknownItems' && error.kind !== 'invalidMessage')
      return t(`liveImport.${error.kind}`)
    // A later inventory can be broken, or have other unknown items or none.
    const unknown = database.liveImport.unknownItems(snapshot)
    if (!unknown) return t('liveImport.invalidMessage')
    if (unknown.length > 0) return unknownMessage(t, unknown)
    return (
      error.kind === 'invalidMessage' &&
      error.snapshot === snapshot &&
      t('liveImport.invalidMessage')
    )
  }
  if (!current) {
    const message = errorMessage()
    return (
      <>
        {message && (
          <Typography role="alert" color="warning.main">
            {message}
          </Typography>
        )}
        <Typography variant="body2">
          {t('liveImport.automatic', {
            localDiscs: database.discs.size,
            localEngines: database.wengines.size,
            discs: snapshot.discs.length,
            engines: snapshot.wengines.length,
          })}
        </Typography>
        <FormControlLabel
          control={
            <Switch
              checked={mirror}
              onChange={(event) => setMirror(event.target.checked)}
            />
          }
          label={t('liveImport.mirror')}
        />
        <Typography
          variant="body2"
          color={mirror ? 'warning.main' : 'text.secondary'}
        >
          {t(mirror ? 'liveImport.mirrorHint' : 'liveImport.preserve')}
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button color="info" variant="contained" onClick={sync}>
            {t(mirror ? 'liveImport.linkMirror' : 'liveImport.linkAuto')}
          </Button>
          <Button color="secondary" onClick={() => start()}>
            {t('liveImport.review')}
          </Button>
        </Stack>
      </>
    )
  }
  const { review } = pending
  return (
    <CardThemed bgt="dark">
      <CardContent>
        <Stack spacing={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
          <AgentSummary agents={review.agents} />
          <GearSummary label={t('liveImport.discs')} matches={review.discs} />
          <GearSummary
            label={t('liveImport.wengines')}
            matches={review.wengines}
          />
          <Typography variant="body2" color="text.secondary">
            {t('liveImport.preserve')}
          </Typography>
          <GearMatches
            snapshot={snapshot}
            review={review}
            choices={pending.choices}
            onChange={start}
          />
          {review.ready ? (
            <EquipmentChanges changes={review.equipment} />
          ) : (
            <Typography variant="body2">
              {t('liveImport.pendingEquipment')}
            </Typography>
          )}
          <Stack direction="row" spacing={1}>
            <Button
              color="info"
              disabled={!review.ready}
              onClick={() => link(review)}
            >
              {t('liveImport.approve')}
            </Button>
            <Button color="secondary" onClick={cancel}>
              {t('liveImport.cancel')}
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </CardThemed>
  )
}

function AgentSummary({ agents }: { agents: LiveImportPreview['agents'] }) {
  const { t } = useTranslation('page_settings')
  const values = useMemo(() => {
    const counts = { add: 0, update: 0, unchanged: 0 }
    for (const { action } of agents) counts[action]++
    return {
      added: counts.add,
      updated: counts.update,
      unchanged: counts.unchanged,
    }
  }, [agents])
  return (
    <Typography>
      <Trans t={t} i18nKey="liveImport.agents" values={values} />
    </Typography>
  )
}

function GearSummary({
  label,
  matches,
}: {
  label: string
  matches: LiveImportMatch[]
}) {
  const { t } = useTranslation('page_settings')
  const values = useMemo(() => {
    const counts = { separate: 0, match: 0, unresolved: 0 }
    for (const { decision } of matches) counts[decision.kind]++
    return {
      label,
      added: counts.separate,
      matched: counts.match,
      pending: counts.unresolved,
    }
  }, [matches, label])
  return (
    <Typography>
      <Trans t={t} i18nKey="liveImport.gear" values={values} />
    </Typography>
  )
}

function EquipmentChanges({
  changes,
}: {
  changes: LiveImportPreview['equipment']
}) {
  const { t } = useTranslation([
    'page_settings',
    'charNames_gen',
    'discNames_gen',
    'wengineNames_gen',
  ])
  if (!changes.length) return null
  return (
    <div>
      <Typography variant="subtitle2">{t('liveImport.equipment')}</Typography>
      <Stack
        component="ul"
        aria-label={t('liveImport.equipment')}
        spacing={0.5}
        sx={{ m: 0, pl: 3, maxHeight: '16rem', overflowY: 'auto' }}
      >
        {changes.map(({ agent, slot, before, after }) => {
          function label(item: typeof before) {
            if (!item) return t('liveImport.empty')
            const name =
              slot === 'wengine'
                ? t(`wengineNames_gen:${item.key}`)
                : t(`discNames_gen:${item.key}`)
            return `${name} (${item.id})`
          }
          return (
            <Typography component="li" variant="body2" key={`${agent}:${slot}`}>
              {t('liveImport.move', {
                agent: t(`charNames_gen:${agent}`),
                position:
                  slot === 'wengine'
                    ? t('liveImport.wengine')
                    : t('liveImport.discSlot', { slot }),
                before: label(before),
                after: label(after),
              })}
            </Typography>
          )
        })}
      </Stack>
    </div>
  )
}
