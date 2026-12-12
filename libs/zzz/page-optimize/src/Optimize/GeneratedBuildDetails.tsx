import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CompareCalcContext } from '@genshin-optimizer/game-opt/sheet-ui'
import type { GeneratedBuild } from '@genshin-optimizer/zzz/db'
import { useCharacterContext, useTeam } from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcProvider,
  CharStatsDisplay,
  dimReadForDisplay,
  TagTitle,
  useCharCatalogRows,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import { EquipGrid } from '@genshin-optimizer/zzz/ui'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Box, Button, Stack, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

export function GeneratedBuildDetails({
  build,
  number,
}: {
  build: GeneratedBuild
  number: number
}) {
  const { t } = useTranslation('page_optimize')
  const character = useCharacterContext()!
  const team = useTeam(character.key)!
  const equipped = useZzzCalcContext()
  const [showSheet, setShowSheet] = useState(false)
  return (
    <CharCalcProvider
      character={character}
      team={team}
      discIds={build.discIds}
      wengineId={build.wengineId}
    >
      <Stack spacing={1} sx={{ overflowWrap: 'anywhere' }}>
        <ChangedStats equipped={equipped} />
        <Button
          variant="outlined"
          aria-label={t('buildCalculationSheet', { number })}
          aria-expanded={showSheet}
          endIcon={showSheet ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          onClick={() => setShowSheet((shown) => !shown)}
          sx={{ alignSelf: 'flex-start', minHeight: 44 }}
        >
          {t('fullCalculationSheet')}
        </Button>
        {showSheet && (
          <CompareCalcContext.Provider value={equipped as Calculator}>
            <CharStatsDisplay />
          </CompareCalcContext.Provider>
        )}
        <EquipGrid discIds={build.discIds} wengineId={build.wengineId} />
      </Stack>
    </CharCalcProvider>
  )
}

function ChangedStats({
  equipped,
}: {
  equipped: ReturnType<typeof useZzzCalcContext>
}) {
  const { t } = useTranslation('page_optimize')
  const titleId = useId()
  const character = useCharacterContext()!
  const calc = useZzzCalcContext()
  const { ref } = useResolvedOptTarget()
  const { statRows } = useCharCatalogRows(character.key, calc)
  if (!equipped || !calc) return null

  const changes = statRows.flatMap((row) => {
    const stat = dimReadForDisplay(row, 'final', ref)
    if (!stat) return []
    const unit = getUnitStr(stat.tag.q ?? '')
    const before = valueString(equipped.compute(stat.read).val, unit)
    const after = valueString(calc.compute(stat.read).val, unit)
    return before === after ? [] : [{ tag: stat.tag, before, after }]
  })
  if (!changes.length) return <Typography>{t('noStatChanges')}</Typography>
  return (
    <Box>
      <Typography id={titleId} component="p" variant="subtitle2">
        {t('changedStats')}
      </Typography>
      <Box
        component="ul"
        aria-labelledby={titleId}
        sx={{
          m: 0,
          p: 0,
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 18rem), 1fr))',
          columnGap: 2,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {changes.map(({ tag, before, after }) => (
          <Typography
            key={tag.q}
            component="li"
            variant="body2"
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              columnGap: 1,
              py: 0.5,
            }}
          >
            <TagTitle tag={tag} />
            <span>
              {before} → <strong>{after}</strong>
            </span>
          </Typography>
        ))}
      </Box>
    </Box>
  )
}
