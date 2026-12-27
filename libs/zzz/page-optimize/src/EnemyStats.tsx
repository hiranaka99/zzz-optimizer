import { NumberInputLazy } from '@genshin-optimizer/common/ui'
import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import { DocumentDisplay } from '@genshin-optimizer/game-opt/sheet-ui'
import type { EnemyStatsTag } from '@genshin-optimizer/zzz/db'
import {
  enemyStatKeys,
  getTeamEnemy,
  getTeamTarget,
  type Team,
} from '@genshin-optimizer/zzz/db'
import {
  isResKey,
  useCharacterContext,
  useDatabaseContext,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import * as enemyMeta from '@genshin-optimizer/zzz/formula/meta/common/enemy'
import { TagDisplay } from '@genshin-optimizer/zzz/formula-ui'
import { Box, InputAdornment, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { EnemyPresetField } from './Enemy/EnemyPresetField'
import { EnemyResTable, partitionEnemyStats } from './Enemy/EnemyResTable'
import { StatAttributeDropdown } from './StatDropdowns'
import { AddStatDropdown, StatEditorRow } from './StatEditorControls'

const hasSeveralHits = (team: Team) => getTeamTarget(team).hits.length > 1

export function EnemyStatsSection() {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { key: characterKey } = useCharacterContext()!
  const { enemyDef, enemyStunMultiplier, enemyStats } = useTeamSlice(
    characterKey,
    getTeamEnemy
  )

  const several = useTeamSlice(characterKey, hasSeveralHits)

  function setStat(tag: EnemyStatsTag, value: number | null, index?: number) {
    database.teams.setEnemyStat(characterKey, tag, value, index)
  }
  function removeStats(indices: ReadonlySet<number>) {
    const team = database.teams.get(characterKey)
    if (!team) return
    const current = getTeamEnemy(team)
    const nextStats = current.enemyStats.filter((_, i) => !indices.has(i))
    if (nextStats.length === current.enemyStats.length) return
    database.teams.setEnemy(characterKey, {
      ...current,
      enemyStats: nextStats,
    })
  }
  const { resRows, otherStats } = partitionEnemyStats(enemyStats)

  return (
    <Stack spacing={1}>
      <EnemyPresetField />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <NumberInputLazy
          label="Enemy DEF"
          value={enemyDef}
          slotProps={{ htmlInput: { min: 0, sx: { width: '4em' } } }}
          onChange={(v) => database.teams.set(characterKey, { enemyDef: v })}
        />
        <NumberInputLazy
          label="Enemy Stun DMG Multiplier"
          value={enemyStunMultiplier}
          slotProps={{
            htmlInput: { min: 0, sx: { width: '10em' } },
            input: {
              endAdornment: <InputAdornment position="end">%</InputAdornment>,
            },
          }}
          onChange={(v) =>
            database.teams.set(characterKey, { enemyStunMultiplier: v })
          }
        />
      </Box>
      <DocumentDisplay document={enemyDoc} />
      {several && (
        <Typography variant="body2" color="textSecondary">
          {t('stunnedFirstHit')}
        </Typography>
      )}
      {resRows.length > 0 && (
        <EnemyResTable
          rows={resRows}
          onSetStat={setStat}
          onRemoveRow={removeStats}
        />
      )}
      {otherStats.map(({ stat: { tag, value }, index }) => (
        <StatEditorRow
          key={`${tag.q}:${tag.attribute}:${index}`}
          stat={tag.q}
          value={value}
          onChange={(value) => setStat(tag, value, index)}
          deleteLabel="Delete Enemy Stat"
          onDelete={() => setStat(tag, null, index)}
        >
          <Typography>
            <TagDisplay tag={tag} />
          </Typography>
          {(isResKey(tag.q) || tag.q === 'resRed_') && (
            <StatAttributeDropdown
              tag={tag}
              onChange={(tag) => setStat(tag, value, index)}
            />
          )}
        </StatEditorRow>
      ))}
      <AddStatDropdown
        title="Add enemy stat"
        keys={enemyStatKeys}
        onSelect={(q) => setStat({ q }, 0)}
      >
        {(q) => (
          <TagDisplay
            tag={{ q, qt: 'common', et: 'enemy', sheet: 'agg' }}
            showPercent
          />
        )}
      </AddStatDropdown>
    </Stack>
  )
}

const enemyDoc: Document = {
  type: 'conditional',
  conditional: {
    label: 'Enemy is Stunned',
    metadata: enemyMeta.conditionals.isStunned,
  },
}
