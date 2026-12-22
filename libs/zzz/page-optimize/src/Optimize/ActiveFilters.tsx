import { getUnitStr } from '@genshin-optimizer/common/util'
import {
  allSpecialtyKeys,
  discMaxLevel,
  discSlotToMainStatKeys,
  statKeyTextMap,
  wengineMaxLevel,
} from '@genshin-optimizer/zzz/consts'
import type { OptConfig } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import CloseIcon from '@mui/icons-material/Close'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import { Box, Button, Typography, useMediaQuery, useTheme } from '@mui/material'
import { type RefObject, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { type FilterKind, useRestoreDefaults } from './EquipmentFilterControls'

type Rule = { label: string; clear: Partial<OptConfig>; isDefault?: boolean }
type Opener = { opener: RefObject<HTMLButtonElement | null> }

function levelRange(low: number, high: number) {
  return low === high ? low : `${low}–${high}`
}

export function ActiveDiscFilters({ opener }: Opener) {
  const { t } = useTranslation(['page_optimize', 'discNames_gen'])
  const { optConfig } = useContext(OptConfigContext)
  const rules: Rule[] = []
  for (const pieces of [2, 4] as const) {
    const key = `setFilter${pieces}` as const
    const sets = optConfig[key]
    if (!sets.length) continue
    rules.push({
      label: t('restrictions.set', {
        pieces,
        name:
          sets.length === 1
            ? t(`discNames_gen:${sets[0]}`)
            : t('restrictions.setCount', { count: sets.length }),
      }),
      clear: { [key]: [] },
    })
  }
  const { levelLow, levelHigh } = optConfig
  if (levelLow !== 0 || levelHigh !== discMaxLevel.S)
    rules.push({
      label: t('restrictions.discLevel', {
        range: levelRange(levelLow, levelHigh),
      }),
      clear: { levelLow: 0, levelHigh: discMaxLevel.S },
      isDefault: levelLow === discMaxLevel.S && levelHigh === discMaxLevel.S,
    })
  for (const slot of ['4', '5', '6'] as const) {
    const key = `slot${slot}` as const
    const allowed = optConfig[key]
    const all = discSlotToMainStatKeys[slot]
    if (all.every((stat) => allowed.includes(stat))) continue
    const [stat] = allowed
    rules.push({
      label: t('restrictions.slot', {
        slot,
        stats:
          allowed.length === 1
            ? `${statKeyTextMap[stat] ?? stat}${getUnitStr(stat)}`
            : t('restrictions.statCount', { count: allowed.length }),
      }),
      clear: { [key]: [...all] },
    })
  }
  if (!optConfig.allowRainbow)
    rules.push({
      label: t('restrictions.layout'),
      clear: { allowRainbow: true },
      isDefault: true,
    })
  if (!optConfig.useEquipped)
    rules.push({
      label: t('restrictions.discOwners'),
      clear: { useEquipped: true },
      isDefault: true,
    })
  return (
    <RuleButtons
      rules={rules}
      opener={opener}
      kind="disc"
      defaults={t('restrictions.discDefaults')}
    />
  )
}

export function ActiveWengineFilters({ opener }: Opener) {
  const { t } = useTranslation(['page_optimize', 'page_wengine'])
  const { optConfig } = useContext(OptConfigContext)
  const { key } = useCharacterContext()!
  const { wlevelLow, wlevelHigh, wEngineTypes, useEquippedWengine } = optConfig
  const rules: Rule[] = []
  if (wlevelLow !== 0 || wlevelHigh !== wengineMaxLevel)
    rules.push({
      label: t('restrictions.wengineLevel', {
        range: levelRange(wlevelLow, wlevelHigh),
      }),
      clear: { wlevelLow: 0, wlevelHigh: wengineMaxLevel },
      isDefault:
        wlevelLow === wengineMaxLevel && wlevelHigh === wengineMaxLevel,
    })
  if (!allSpecialtyKeys.every((type) => wEngineTypes.includes(type)))
    rules.push({
      label: t('restrictions.specialty', {
        names:
          wEngineTypes
            .map((type) => t(`page_wengine:specialty.${type}`))
            .join(', ') || t('restrictions.none'),
      }),
      clear: { wEngineTypes: [...allSpecialtyKeys] },
      isDefault:
        wEngineTypes.length === 1 &&
        wEngineTypes[0] === getCharacterMeta(key).specialty,
    })
  if (!useEquippedWengine)
    rules.push({
      label: t('restrictions.wengineOwners'),
      clear: { useEquippedWengine: true },
      isDefault: true,
    })
  return (
    <RuleButtons
      rules={rules}
      opener={opener}
      kind="wengine"
      defaults={t('restrictions.wengineDefaults')}
    />
  )
}

function RuleButtons({
  rules,
  opener,
  kind,
  defaults,
}: Opener & {
  rules: Rule[]
  kind: FilterKind
  defaults: string
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { optConfigId } = useContext(OptConfigContext)
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'))
  const { changed, restore } = useRestoreDefaults(kind)
  const defaultRules = rules.filter((rule) => rule.isDefault)
  function group(items: Rule[], heading?: string) {
    if (!items.length) return null
    return (
      <Box
        role="group"
        aria-label={heading ?? t('restrictions.custom')}
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 0.75,
        }}
      >
        {heading && !compact && (
          <Typography variant="caption">
            {t('restrictions.defaults')}
          </Typography>
        )}
        {items.map(({ label, clear }) => (
          <Button
            key={label}
            aria-label={t('restrictions.remove', { label })}
            size="small"
            variant={heading ? 'text' : 'outlined'}
            color="inherit"
            endIcon={<CloseIcon />}
            sx={{
              maxWidth: '100%',
              minHeight: { xs: 44, sm: 32 },
              overflowWrap: 'anywhere',
              '&:focus-visible': { outline: '2px solid currentColor' },
            }}
            onClick={() => {
              database.optConfigs.set(optConfigId, clear)
              opener.current?.focus()
            }}
          >
            {label}
          </Button>
        ))}
      </Box>
    )
  }
  if (!rules.length && !changed) return null
  return (
    <>
      {group(rules.filter((rule) => !rule.isDefault))}
      {compact && defaultRules.length > 0 ? (
        <Box component="details">
          <Box
            component="summary"
            sx={{
              cursor: 'pointer',
              typography: 'body2',
              lineHeight: '44px',
              color: 'text.secondary',
            }}
          >
            {defaults} (<strong>{defaultRules.length}</strong>)
          </Box>
          {group(defaultRules, defaults)}
        </Box>
      ) : (
        group(defaultRules, defaults)
      )}
      {changed && (
        <Button
          variant="text"
          size="small"
          color="inherit"
          startIcon={<RestartAltIcon />}
          sx={{ alignSelf: 'flex-start', minHeight: { xs: 44, sm: 32 } }}
          onClick={() => {
            restore()
            opener.current?.focus()
          }}
        >
          {t('restoreDefaults')}
        </Button>
      )}
    </>
  )
}
