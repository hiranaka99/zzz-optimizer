import { getUnitStr } from '@genshin-optimizer/common/util'
import type {
  ICachedDisc,
  LiveDisc,
  LiveImportChoices,
  LiveImportPreview,
  LiveSnapshot,
  LiveWengine,
} from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import {
  Button,
  Divider,
  FormControlLabel,
  Pagination,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

const pageSize = 10

export function GearMatches({
  snapshot,
  review,
  choices,
  onChange,
}: {
  snapshot: LiveSnapshot
  review: LiveImportPreview
  choices: LiveImportChoices
  onChange: (choices: LiveImportChoices) => void
}) {
  const { database } = useDatabaseContext()
  const [page, setPage] = useState(1)
  const { t } = useTranslation([
    'page_settings',
    'discNames_gen',
    'wengineNames_gen',
    'charNames_gen',
    'statKey_gen',
  ])
  const used = new Set(Object.values(choices))
  const rows = [...review.discs, ...review.wengines].filter(
    (row) =>
      row.decision.kind === 'unresolved' || Object.hasOwn(choices, row.id)
  )
  if (!rows.length) return null
  const items = new Map(
    [...snapshot.discs, ...snapshot.wengines].map((item) => [item.id, item])
  )
  function stat(key: string) {
    return t(`statKey_gen:${key}`) + getUnitStr(key)
  }
  function describe(item: LiveDisc | LiveWengine | ICachedDisc) {
    const details =
      'setKey' in item
        ? t('liveImport.disc', {
            name: t(`discNames_gen:${item.setKey}`),
            slot: item.slotKey,
            rarity: item.rarity,
            level: item.level,
            main: stat(item.mainStatKey),
            stats: item.substats
              .map((s) => `${stat(s.key)} ×${s.upgrades}`)
              .join(', '),
          })
        : t('liveImport.engine', {
            name: t(`wengineNames_gen:${item.key}`),
            level: item.level,
            phase: item.phase,
            modification: item.modification,
          })
    const parts = [
      details,
      item.location
        ? t(`charNames_gen:${item.location}`)
        : t('liveImport.inventory'),
      item.id,
    ]
    if (item.lock !== undefined)
      parts.push(t(item.lock ? 'liveImport.locked' : 'liveImport.unlocked'))
    if ('trash' in item && item.trash !== undefined)
      parts.push(t(item.trash ? 'liveImport.trash' : 'liveImport.kept'))
    return parts.join(' · ')
  }

  return (
    <Stack spacing={1} divider={<Divider />}>
      <Typography>{t('liveImport.resolve')}</Typography>
      {!review.ready && rows.length > 1 && (
        <Button
          color="secondary"
          sx={{ alignSelf: 'start' }}
          onClick={() => {
            const remaining = rows.filter(
              (row) => row.decision.kind === 'unresolved'
            )
            onChange({
              ...choices,
              ...Object.fromEntries(remaining.map(({ id }) => [id, null])),
            })
          }}
        >
          {t('liveImport.separateRemaining')}
        </Button>
      )}
      {rows.length > pageSize && (
        <Pagination
          count={Math.ceil(rows.length / pageSize)}
          page={page}
          onChange={(_, value) => setPage(value)}
        />
      )}
      {rows
        .slice((page - 1) * pageSize, page * pageSize)
        .map(({ id, candidates, decision }) => {
          const localId =
            decision.kind === 'match' ? decision.localId : undefined
          const item = items.get(id)!
          const manager = 'setKey' in item ? database.discs : database.wengines
          return (
            <div key={id}>
              <Typography id={id} sx={{ fontWeight: 'bold' }}>
                {describe(item)}
              </Typography>
              <RadioGroup
                aria-labelledby={id}
                value={decision.kind === 'separate' ? '' : (localId ?? false)}
                onChange={(_, value) =>
                  onChange({ ...choices, [id]: value || null })
                }
              >
                {candidates.map((candidate) => {
                  const local = manager.get(candidate)
                  return (
                    local && (
                      <FormControlLabel
                        key={candidate}
                        value={candidate}
                        disabled={candidate !== localId && used.has(candidate)}
                        control={<Radio size="small" />}
                        label={
                          <Typography variant="body2">
                            {describe(local)}
                          </Typography>
                        }
                      />
                    )
                  )
                })}
                <FormControlLabel
                  value=""
                  control={<Radio size="small" />}
                  label={t('liveImport.separate')}
                />
              </RadioGroup>
            </div>
          )
        })}
    </Stack>
  )
}
