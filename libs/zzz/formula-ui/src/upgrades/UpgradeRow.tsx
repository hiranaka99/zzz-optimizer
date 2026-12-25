import { CardThemed, ImgIcon } from '@genshin-optimizer/common/ui'
import {
  getUnitStr,
  statKeyToFixed,
  toPercent,
  type Unit,
} from '@genshin-optimizer/common/util'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import {
  discMaxLevel,
  getDiscSubStatBaseVal,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { isMaxLevel, type Upgrade } from '@genshin-optimizer/zzz/solver'
import {
  StatDisplay,
  useCharacterNames,
} from '@genshin-optimizer/zzz/ui/character'
import { DiscSetName } from '@genshin-optimizer/zzz/ui/disc'
import { Box, Typography } from '@mui/material'
import { memo, type ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Gain } from './Gain'

/**
 * One upgrade candidate as a list item: which disc it is, and what it does for
 * the target. It takes focus so that a longer list can continue from there.
 */
export const UpgradeRow = memo(function UpgradeRow({
  upgrade,
  unit,
  agent,
  target,
  action,
}: {
  upgrade: Upgrade
  /** Of the target's value */
  unit: Unit
  /** Who the numbers are for, in a list of several Agents */
  agent?: ReactNode
  /** What the numbers are for, in a list of several Agents */
  target?: ReactNode
  /** Something to do with the result, such as a link */
  action?: ReactNode
}) {
  const { t } = useTranslation('upgrades')
  const { disc } = upgrade
  return (
    <CardThemed
      component="li"
      bgt="light"
      tabIndex={-1}
      sx={{
        listStyle: 'none',
        borderRadius: '12px',
        p: 1,
        display: 'grid',
        gap: 1,
        columnGap: 2,
        alignItems: 'start',
        overflowWrap: 'anywhere',
        gridTemplateColumns: 'minmax(0, 1fr)',
        '@container upgrades (min-width: 720px)': {
          gridTemplateColumns: 'minmax(0, 1fr) minmax(20rem, 26rem)',
        },
      }}
    >
      <Box sx={{ display: 'flex', gap: 1, minWidth: 0 }}>
        <ImgIcon
          size={3}
          src={discDefIcon(disc.setKey)}
          sx={{ m: 0, flexShrink: 0 }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700 }}>
            {agent && <>{agent}, </>}
            {t('row.slot', { slot: disc.slotKey })} ·{' '}
            <DiscSetName setKey={disc.setKey} />
          </Typography>
          <DiscDetails disc={disc} />
          <ComparedWith upgrade={upgrade} />
        </Box>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        {target}
        <Numbers upgrade={upgrade} unit={unit} />
        {action}
      </Box>
    </CardThemed>
  )
})

function DiscDetails({ disc }: { disc: ICachedDisc }) {
  const { t } = useTranslation('upgrades')
  const { names } = useCharacterNames()
  const { rarity, level, mainStatKey, substats, location } = disc
  return (
    <>
      <Typography variant="body2">
        <Trans
          t={t}
          i18nKey="row.level"
          values={{ rarity, level, max: discMaxLevel[rarity] }}
          components={{ strong: <strong /> }}
        />
        {' · '}
        <strong>
          <StatDisplay statKey={mainStatKey} showPercent disableIcon />
        </strong>
        {location && ` · ${t('row.wornBy', { agent: names[location] })}`}
      </Typography>
      <Typography
        variant="body2"
        component="div"
        sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.5 }}
      >
        {substats.map(
          ({ key, upgrades }) =>
            key && (
              <span key={key}>
                <StatDisplay statKey={key} disableIcon />{' '}
                {toPercent(
                  getDiscSubStatBaseVal(key, rarity) * upgrades,
                  key
                ).toFixed(statKeyToFixed(key))}
                {getUnitStr(key)}
                {upgrades > 1 && ` (+${upgrades - 1})`}
              </span>
            )
        )}
      </Typography>
    </>
  )
}

/** Points out what the player may not expect the disc to be compared with. */
function ComparedWith({ upgrade }: { upgrade: Upgrade }) {
  const { t } = useTranslation('upgrades')
  const { disc, equipped, kind } = upgrade
  const key = !equipped
    ? 'emptySlot'
    : equipped.id === disc.id
      ? 'itself'
      : !isMaxLevel(equipped) && 'unfinished'
  return (
    <>
      {key && (
        <Typography variant="body2" sx={{ color: 'info.light' }}>
          <Trans
            t={t}
            i18nKey={`row.${key}`}
            values={
              equipped && {
                level: equipped.level,
                max: discMaxLevel[equipped.rarity],
              }
            }
            components={{ strong: <strong /> }}
          />
        </Typography>
      )}
      {kind === 'unknown' && (
        <Typography variant="body2" color="text.secondary">
          {t('row.unknownOdds')}
        </Typography>
      )}
    </>
  )
}

function Numbers({ upgrade, unit }: { upgrade: Upgrade; unit: Unit }) {
  const { t } = useTranslation('upgrades')
  const { current } = upgrade
  const gain = (value: number) => (
    <Gain key="gain" value={value} current={current} unit={unit} />
  )
  const numbers: [label: string, value: ReactNode][] =
    upgrade.kind === 'exact'
      ? [[t('row.gain'), gain(upgrade.value)]]
      : upgrade.kind === 'rolled'
        ? [
            [t('row.average'), gain(upgrade.average)],
            [t('row.chance'), chanceText(upgrade.chance)],
            [t('row.best'), gain(upgrade.best)],
          ]
        : [
            [t('row.best'), gain(upgrade.best)],
            [t('row.worst'), gain(upgrade.worst)],
          ]
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        columnGap: 1,
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {numbers.map(([label, value]) => (
        <div key={label}>
          <Typography component="dt" variant="body2" color="text.secondary">
            {label}
          </Typography>
          <Typography component="dd" sx={{ m: 0, fontWeight: 700 }}>
            {value}
          </Typography>
        </div>
      ))}
    </Box>
  )
}

/** Never rounds a chance to certain or impossible. */
function chanceText(chance: number) {
  const percent = Math.round(chance * 100)
  if (percent === 0 && chance > 0) return '<1%'
  if (percent === 100 && chance < 1) return '>99%'
  return `${percent}%`
}
