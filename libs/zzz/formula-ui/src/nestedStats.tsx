import type { NestedStats } from '@genshin-optimizer/game-opt/sheet-ui'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { flatAndPercentStats } from '@genshin-optimizer/zzz/formula'
import { StatStageName } from './components'
import { formulaValueKind, formulaValueString } from './formulaValueKind'

const stages: ReadonlySet<string> = new Set([
  'base',
  'initial',
  'combat',
  'final',
])
const cappedStats: ReadonlySet<string> = new Set([
  'cappedCrit_',
  'anom_cappedCrit_',
])

/** Whether `tag` is a stat of a squad member or the enemy that can be opened. */
export function isOpenableStat({ et, qt, q }: Tag): boolean {
  if (q && et === 'enemy') return qt === 'common'
  if (!q || !qt || (et !== 'own' && et !== 'target')) return false
  return stages.has(qt) || (qt === 'common' && cappedStats.has(q))
}

/** The stat that a flat or percentage bonus is for: `atk` for `atk_`. */
function scaledStat({ q }: Tag) {
  return flatAndPercentStats.find((stat) => q === stat || q === `${stat}_`)
}

const formatOf = (tag: Tag) => {
  const kind = formulaValueKind(tag)
  return (value: number) => formulaValueString(value, kind)
}

export const nestedStats: NestedStats = {
  describe: (tag) =>
    isOpenableStat(tag as Tag)
      ? {
          name: <StatStageName tag={tag as Tag} />,
          format: formatOf(tag as Tag),
        }
      : undefined,
  describeFlat: (tag) => ({
    name: <StatStageName tag={tag as Tag} flat />,
    format: formatOf(tag as Tag),
  }),
  // Sheer Force comes from ATK and HP. Its in-combat part reads what ATK and HP
  // gain, so both parts together are a share of the final ATK and HP.
  derivedFrom: (stat, reads) => {
    const [q, ...others] = new Set(
      reads.map(({ tag }) => scaledStat(tag as Tag))
    )
    if (!q || others.length) return undefined
    const from: Tag = { ...(stat as Tag), q }
    return {
      key: q,
      name: <StatStageName tag={from} from />,
      stat: stat.qt === 'combat' ? undefined : from,
    }
  },
}
