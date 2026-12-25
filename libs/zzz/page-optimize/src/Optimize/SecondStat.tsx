import { CardThemed, DropdownButton } from '@genshin-optimizer/common/ui'
import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import {
  type CharacterKey,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import {
  getSecondStat,
  newStatFilterTag,
  type OptConfig,
  type StatFilterTag,
  StatFilterTagToTag,
  statFilterStatKeys,
} from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { Read } from '@genshin-optimizer/zzz/formula'
import { useEquippedValue } from '@genshin-optimizer/zzz/formula-ui'
import { StatDisplay } from '@genshin-optimizer/zzz/ui/character'
import LowPriorityIcon from '@mui/icons-material/LowPriority'
import { Box, CardContent, Divider, MenuItem, Typography } from '@mui/material'
import { useContext, useId, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useTargetAgent } from '../targetChoice'
import { AttributeDropdown, QtDropdown, statLimitLabel } from './StatFilterCard'

/**
 * The stat that decides between equally good builds of a search. Only one for
 * the target of another Agent has it: often much of the gear changes nothing
 * for that target, while the own one ranks nearly every build by itself.
 */
export function useSecondStat(): StatFilterTag | undefined {
  const { optConfig } = useContext(OptConfigContext)
  return useTargetAgent() && getSecondStat(optConfig)
}

/** What a build has of it, such as "Energy Regen 2.81". */
export function SecondStatValue({
  stat,
  value,
}: {
  stat: StatFilterTag
  value: number
}) {
  const label = useSecondStatLabel()
  return (
    <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
      {label(stat)} <strong>{secondStatText(stat, value)}</strong>
    </Typography>
  )
}

export const secondStatText = ({ q }: StatFilterTag, value: number) =>
  valueString(value, getUnitStr(q))

/** Final is what the game shows, so only the others are named. */
export function useSecondStatLabel() {
  const { t } = useTranslation('page_optimize')
  return (stat: StatFilterTag) =>
    stat.qt && stat.qt !== 'final'
      ? `${t(`statLimits.${stat.qt}`)} ${statLimitLabel(stat)}`
      : statLimitLabel(stat)
}

/** The second stat of the gear that the calculator around it has. */
export function EquippedSecondStat() {
  const stat = useSecondStat()
  const equippedValue = useEquippedValue(useCharacterContext()!.key)
  const value = useMemo(
    () => stat && equippedValue(new Read(StatFilterTagToTag(stat), undefined)),
    [stat, equippedValue]
  )
  if (!stat || value === undefined) return null
  return <SecondStatValue stat={stat} value={value} />
}

/** Chooses the second stat of a search for another Agent's target. */
export function SecondStatCard({ agent }: { agent: CharacterKey }) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { database } = useDatabaseContext()
  const { optConfigId } = useContext(OptConfigContext)
  const geared = useCharacterContext()!.key
  const stat = useSecondStat()
  const titleId = useId()
  const setStat = (secondStat: OptConfig['secondStat']) =>
    database.optConfigs.set(optConfigId, { secondStat })
  const name = stat
    ? statKeyTextMap[stat.q] + getUnitStr(stat.q)
    : t('secondStat.none')
  return (
    <CardThemed
      bgt="light"
      role="group"
      aria-labelledby={titleId}
      sx={{ minWidth: 0, maxWidth: '100%', flexBasis: '16rem' }}
    >
      <CardContent>
        <Typography
          id={titleId}
          component="h2"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            fontWeight: 'bold',
          }}
        >
          <LowPriorityIcon fontSize="small" />
          {t('secondStat.title')}
        </Typography>
      </CardContent>
      <Divider />
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <DropdownButton
            focusMenu
            variant="outlined"
            color="inherit"
            title={stat ? <StatDisplay statKey={stat.q} showPercent /> : name}
            aria-label={t('secondStat.choose', { stat: name })}
            sx={{ minHeight: 44 }}
          >
            <MenuItem
              role="menuitemradio"
              aria-checked={!stat}
              selected={!stat}
              onClick={() => setStat(null)}
            >
              {t('secondStat.none')}
            </MenuItem>
            {statFilterStatKeys.map((key) => (
              <MenuItem
                key={key}
                role="menuitemradio"
                aria-checked={stat?.q === key}
                selected={stat?.q === key}
                // Choosing the same one again keeps its other options.
                onClick={() =>
                  stat?.q !== key && setStat(newStatFilterTag(key))
                }
              >
                <StatDisplay statKey={key} showPercent />
              </MenuItem>
            ))}
          </DropdownButton>
          {stat && (
            <QtDropdown
              stat={statLimitLabel(stat)}
              qt={stat.qt}
              setQt={(qt) => setStat({ ...stat, qt })}
            />
          )}
          {stat?.q === 'dmg_' && (
            <AttributeDropdown
              tag={stat}
              setAttribute={(attribute) => {
                const { attribute: _, ...rest } = stat
                setStat(attribute ? { ...rest, attribute } : rest)
              }}
            />
          )}
        </Box>
        <Typography variant="body2" color="text.secondary">
          {t('secondStat.help', {
            agent: t(`charNames_gen:${agent}`),
            geared: t(`charNames_gen:${geared}`),
          })}
        </Typography>
      </CardContent>
    </CardThemed>
  )
}
