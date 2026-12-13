import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
import { CardThemed } from '@genshin-optimizer/common/ui'
import type {
  LiveImportChoices,
  LiveImportMatch,
  LiveImportPreview,
  LiveSnapshot,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { useDatabaseContext, useLiveImport } from '@genshin-optimizer/zzz/db-ui'
import {
  Button,
  CardContent,
  FormControlLabel,
  Stack,
  Switch,
  Typography,
} from '@mui/material'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GearMatches } from './GearMatches'

export function LiveImportCard() {
  const { t } = useTranslation('page_settings')
  const {
    enabled,
    setEnabled,
    status,
    activeOrigin,
    snapshot,
    linkedSlot,
    problem,
  } = useLiveImport()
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
              disabled={status === 'unsupported'}
              onChange={(event) => setEnabled(event.target.checked)}
            />
          }
        />
        <Typography role="status" variant="body2" color="text.secondary">
          {linkedSlot
            ? t('liveImport.switchSlot', { slot: linkedSlot })
            : status === 'standby' && activeOrigin
              ? t('liveImport.otherTab', { origin: activeOrigin })
              : t(`liveImport.${problem ?? status}`)}
        </Typography>
        {snapshot && (
          <Stack spacing={1} sx={{ mt: 1, overflowWrap: 'anywhere' }}>
            <Typography variant="subtitle1">
              {t('liveImport.verified', { account: snapshot.account.id })}{' '}
              {status !== 'paused' && (
                <>→ {t('liveImport.slot', { slot: database.dbIndex, name })}</>
              )}
            </Typography>
            {status === 'reviewRequired' && (
              <Review
                key={database.dbIndex}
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
  const [error, setError] = useState<'changed' | 'invalidMessage' | 'failed'>()
  const current =
    pending?.snapshot === snapshot && pending.database === database
  useEffect(() => () => database.liveImport.cancel(), [database, snapshot])
  function start(choices: LiveImportChoices = {}) {
    const plan = database.liveImport.preview(snapshot, choices)
    if (typeof plan === 'string') {
      cancel()
      return setError(plan === 'invalid' ? 'invalidMessage' : 'changed')
    }
    setError(undefined)
    setPending({ snapshot, database, review: plan, choices })
  }
  function cancel() {
    database.liveImport.cancel()
    setPending(undefined)
  }
  if (!current)
    return (
      <>
        {(pending || error) && (
          <Typography role="alert" color="warning.main">
            {t(`liveImport.${error ?? 'changed'}`)}
          </Typography>
        )}
        <Button
          color="info"
          sx={{ alignSelf: 'start' }}
          onClick={() => start()}
        >
          {t('liveImport.review')}
        </Button>
      </>
    )
  const { review } = pending
  function gearSummary(label: string, matches: LiveImportMatch[]) {
    return t('liveImport.gear', {
      label,
      added: matches.filter((m) => m.localId === null).length,
      matched: matches.filter((m) => m.localId).length,
      pending: matches.filter((m) => m.localId === undefined).length,
    })
  }
  return (
    <CardThemed bgt="dark">
      <CardContent>
        <Stack spacing={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
          <Typography>
            {t('liveImport.agents', {
              added: review.agents.filter((a) => a.action === 'add').length,
              updated: review.agents.filter((a) => a.action === 'update')
                .length,
              unchanged: review.agents.filter((a) => a.action === 'unchanged')
                .length,
            })}
          </Typography>
          <Typography>
            {gearSummary(t('liveImport.discs'), review.discs)}
          </Typography>
          <Typography>
            {gearSummary(t('liveImport.wengines'), review.wengines)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('liveImport.preserve')}
          </Typography>
          <GearMatches
            snapshot={snapshot}
            review={review}
            choices={pending.choices}
            onChange={start}
          />
          <Stack direction="row" spacing={1}>
            <Button
              disabled={!review.ready}
              onClick={() => {
                const result = confirm(review)
                if (result !== 'applied') {
                  cancel()
                  setError(result)
                }
              }}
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
