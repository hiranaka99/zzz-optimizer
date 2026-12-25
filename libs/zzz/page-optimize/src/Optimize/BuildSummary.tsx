import { ImgIcon } from '@genshin-optimizer/common/ui'
import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import {
  allDiscSlotKeys,
  type CharacterKey,
  type DiscSetKey,
  isDiscSetKey,
  isWengineKey,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import type { BuildEquipPlan, BuildGear } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  type useDiscs,
  type useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { own } from '@genshin-optimizer/zzz/formula'
import {
  BuildCalcProvider,
  BuildOptTargetProvider,
  largestHit,
  useEquippedHitTotals,
  useEquippedValue,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { StatDisplay } from '@genshin-optimizer/zzz/ui/character'
import { DiscSetName } from '@genshin-optimizer/zzz/ui/disc'
import { WengineName } from '@genshin-optimizer/zzz/ui/wengine'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { Box, Typography } from '@mui/material'
import { type ReactNode, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { useTargetAgent } from '../targetChoice'
import { TakenGear } from './TakenGear'

/** The build that the other rows are compared with, instead of equipped gear. */
export type PinnedBuild = {
  build: BuildGear
  title: string
  /** The title as it reads within a sentence. */
  name: string
  /** What a result scored in its search. Saved builds have no such score. */
  value?: number
  /** What each of several hits added to that. */
  hitValues?: number[]
  /** Whose target its search was for, if not the own one. */
  targetAgent?: CharacterKey | undefined
}

export type BuildSummaryProps = BuildEquipment & {
  build: BuildGear
  title: string
  /** The first column, with the title and what the build scores. */
  score: ReactNode
  /** Says which Agents the build takes gear from. */
  plan: BuildEquipPlan | undefined
  /** Shows the slots of each set, to tell equal scores apart. */
  tied?: boolean
  pinned?: PinnedBuild
  /** `KeyStats` or `CurrentKeyStats`, which read the build's calculator. */
  keyStats: ReactNode
  idleSet?: DiscSetKey
}

type BuildEquipment = {
  discs: ReturnType<typeof useDiscs>
  wengine: ReturnType<typeof useWengine>
}

/**
 * One column per kind of information, so that the rows can be compared down the
 * list. Narrow lists put them on two lines, and phones below each other.
 */
const columnsSx = {
  display: 'grid',
  flexGrow: 1,
  minWidth: 0,
  gap: 1,
  columnGap: 1.5,
  overflowWrap: 'anywhere',
  gridTemplateColumns: 'minmax(0, 1fr)',
  '@container builds (min-width: 640px)': {
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  },
  '@container builds (min-width: 1180px)': {
    gridTemplateColumns:
      'minmax(11rem, 1.3fr) minmax(8.5rem, 1fr) minmax(9.5rem, 1.1fr) minmax(11rem, 1.3fr) minmax(15rem, 1.3fr)',
    alignItems: 'start',
  },
} as const

export function BuildSummary({
  discs,
  wengine,
  build,
  title,
  score,
  plan,
  tied,
  pinned,
  keyStats,
  idleSet,
}: BuildSummaryProps) {
  return (
    <Box role="group" aria-label={title} sx={columnsSx}>
      <Box sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {score}
        <TakenGear plan={plan} />
      </Box>
      <EquipmentSummary
        discs={discs}
        wengine={wengine}
        build={build}
        tied={tied}
        pinned={pinned}
        idleSet={idleSet}
      />
      {/* A new W-Engine loads its sheet first */}
      <Suspense fallback={<div />}>
        <BuildCalcProvider discIds={build.discIds} wengineId={build.wengineId}>
          {keyStats}
        </BuildCalcProvider>
      </Suspense>
    </Box>
  )
}

/**
 * The stats that gear changes and the damage formula reads, by metric. See
 * `prep.ts`, `dmg.ts`, `daze.ts` and `anomalyBuildup.ts` in zzz-formula. Other
 * metrics scale with a stat that depends on the agent, so they list none.
 */
const metricStats: Partial<
  Record<string, readonly (keyof typeof own.final)[]>
> = {
  standardDmg: ['crit_', 'crit_dmg_', 'atk'],
  sheerDmg: ['crit_', 'crit_dmg_', 'sheerForce'],
  sharpDmg: ['crit_', 'laceration_dmg_', 'def'],
  anomalyDmg: ['anomProf', 'atk', 'pen_'],
  anomBuildup: ['anomMas'],
  dazeBuildup: ['impact'],
}

/** The wearer's key stats for the metric that the build is scored on. */
export function KeyStats({ dim = '' }: { dim?: string }) {
  const equippedValue = useEquippedValue(useCharacterContext()!.key)
  const stats = metricStats[dim]
  if (!stats) return null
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
      {stats.map((stat) => (
        <div key={stat}>
          <Typography
            component="dt"
            variant="body2"
            sx={{ color: 'text.secondary', overflowWrap: 'normal' }}
          >
            {statKeyTextMap[stat]}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0 }}>
            <strong>
              {valueString(
                equippedValue(own.final[stat]) ?? 0,
                getUnitStr(stat)
              )}
            </strong>
          </Typography>
        </div>
      ))}
    </Box>
  )
}

/** Whether a build's own gear can enable or disable one of the target's hits. */
export function useTargetDependsOnGear() {
  const { hits } = useResolvedOptTarget()
  const targetAgent = useTargetAgent()
  return (
    !targetAgent &&
    hits.some(
      ({ ref, available }) =>
        ref &&
        (!available || isWengineKey(ref.sheet) || isDiscSetKey(ref.sheet))
    )
  )
}

/** The key stats for the target of now. */
export function CurrentKeyStats() {
  const { several } = useResolvedOptTarget()
  const dependsOnGear = useTargetDependsOnGear()
  if (!several && !dependsOnGear) return <SingleHitKeyStats />
  // The build's gear can enable or disable a hit of the target.
  return (
    <BuildOptTargetProvider>
      {several ? <LargestHitKeyStats /> : <SingleHitKeyStats />}
    </BuildOptTargetProvider>
  )
}

function SingleHitKeyStats() {
  const { hits } = useResolvedOptTarget()
  return <KeyStats dim={hits.find(({ available }) => available)?.ref?.dim} />
}

/** Those of the hit that adds the most to the build. */
function LargestHitKeyStats() {
  const { hits } = useResolvedOptTarget()
  const values = useEquippedHitTotals()
  if (!values) return null
  const largest = largestHit(values, (i) => hits[i].available)
  return <KeyStats dim={hits[largest]?.ref?.dim} />
}

/** "+12.3%", or nothing if the change rounds to zero. */
export function changeText(value: number, base: number) {
  const change = base === 0 ? undefined : (value - base) / base
  if (
    change === undefined ||
    !Number.isFinite(change) ||
    Math.round(change * 1000) === 0
  )
    return undefined
  return `${change > 0 ? '+' : ''}${valueString(change, '%', 1)}`
}

export function Comparison({
  value,
  base,
  label,
  muted = false,
}: {
  value: number
  base: number
  label: string
  /** Every row but the first is below build 1, so red would only be noise. */
  muted?: boolean
}) {
  const change = changeText(value, base)
  const color = value > base ? 'success.light' : 'error.light'
  return (
    <Typography variant="body2" color={muted ? 'textSecondary' : undefined}>
      {base !== 0 && (
        <Box component="strong" sx={change && !muted ? { color } : undefined}>
          {change ?? valueString(0, '%', 1)}{' '}
        </Box>
      )}
      {label}
    </Typography>
  )
}

const mutedSx = { color: 'text.secondary' }
const changedSx = { color: 'info.light' }
const itemSx = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.5,
  // The icons are taller than a line and would overlap in a stack
  minHeight: '1.8em',
} as const

function EquipmentSummary({
  discs,
  wengine,
  build,
  tied,
  pinned,
  idleSet,
}: {
  build: BuildGear
  tied?: boolean
  pinned?: PinnedBuild
  idleSet?: DiscSetKey
} & BuildEquipment) {
  const { t } = useTranslation('page_optimize')
  const character = useCharacterContext()!
  const base = pinned?.build ?? {
    discIds: character.equippedDiscs,
    wengineId: character.equippedWengine,
  }
  const changedSlots = allDiscSlotKeys.filter(
    // An empty slot is an empty string on the Agent.
    (slot) => (build.discIds[slot] || '') !== (base.discIds[slot] || '')
  )
  const sets = new Map<DiscSetKey, string[]>()
  for (const disc of Object.values(discs)) {
    if (!disc) continue
    const slots = sets.get(disc.setKey)
    if (slots) slots.push(disc.slotKey)
    else sets.set(disc.setKey, [disc.slotKey])
  }
  return (
    <>
      <Typography variant="body2" component="div">
        {wengine && (
          <Box component="span" sx={itemSx}>
            <ImgIcon size={1.75} src={wengineAsset(wengine.key, 'icon')} />
            <WengineName wKey={wengine.key} />
          </Box>
        )}
        {(build.wengineId || '') !== (base.wengineId || '') && (
          <Box sx={changedSx}>{t('wengineChanged')}</Box>
        )}
      </Typography>
      <Typography variant="body2" component="div">
        {[...sets].map(([key, slots]) => (
          <Box key={key} sx={{ ...itemSx, display: 'flex' }}>
            <ImgIcon size={1.75} src={discDefIcon(key)} />
            <span>
              <strong>{slots.length}×</strong> <DiscSetName setKey={key} />
              {tied && (
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  {' '}
                  (
                  {t('setSlots', {
                    count: slots.length,
                    slots: slots.join(', '),
                  })}
                  )
                </Box>
              )}
            </span>
          </Box>
        ))}
        {idleSet && (
          <Box sx={{ ...itemSx, color: 'warning.light' }}>
            <WarningAmberIcon fontSize="small" />
            {t('idleSet')}
          </Box>
        )}
      </Typography>
      <Typography variant="body2" component="div">
        <Box
          component="ul"
          aria-label={t('mainStats')}
          sx={{
            // Typography indents its lists with a stronger selector
            '&&': { m: 0, p: 0 },
            '&& > li': { m: 0 },
            listStyle: 'none',
            display: 'flex',
            flexWrap: 'wrap',
            columnGap: 1.5,
            '@container builds (min-width: 1180px)': {
              flexDirection: 'column',
            },
          }}
        >
          {(['4', '5', '6'] as const).map((slot) => {
            const stat = discs[slot]?.mainStatKey
            return (
              stat && (
                <li key={slot}>
                  <Box component="span" sx={{ color: 'text.secondary' }}>
                    {slot}
                  </Box>{' '}
                  <StatDisplay statKey={stat} showPercent disableIcon />
                </li>
              )
            )
          })}
        </Box>
        {pinned?.build !== build && (
          <Box sx={changedSlots.length ? changedSx : mutedSx}>
            {changedSlots.length === allDiscSlotKeys.length
              ? t('allSlotsChanged')
              : changedSlots.length
                ? t('changedSlots', { slots: changedSlots.join(', ') })
                : t('unchangedSlots')}
          </Box>
        )}
      </Typography>
    </>
  )
}
