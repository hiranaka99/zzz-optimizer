import {
  getMonstersDetailedJSONData,
  type MonsterStats,
  monsterElements,
} from '@genshin-optimizer/zzz/dm'
import type { EnemyTable } from '../../../enemies'

export type LeftOutEnemy = {
  monsterId: number
  variantId: number
  name: string
  reason: 'placeholder name' | 'incomplete values' | 'another DEF curve'
}

// "Random Enemy Card" stands for a random card in a story mode board game.
// Names such as "BriefName_Monster_Sobek" are text that isn't written yet.
const isPlaceholder = (name: string) =>
  !name || name.includes('_') || name === 'Random Enemy Card'

// Some bosses only have the second tag, such as Kusarikku. The other tags with
// "Boss" in HakushinData c89ce79 come with one of these two, except for
// "Bookemon_Boss" on "Flame Cantor", an enemy of the board game.
const bossTags = ['Boss', 'MainStoryBoss']

function toValues(stats: Partial<MonsterStats> = {}) {
  const values = [
    stats.Defence,
    stats.StunDamageTakenRatio,
    ...(['DamageRes', 'StunRes', 'BuildupRes'] as const).flatMap((kind) =>
      monsterElements.map((element) => stats[`${element}${kind}`])
    ),
  ]
  return values.every((value) => value !== undefined) ? values : undefined
}

/** The curve as far as it grows. Every later level has its last value. */
function growth({ Curve }: { Curve: number[] }) {
  let end = Curve.length
  while (end > 1 && Curve[end - 1] === Curve[end - 2]) end--
  return Curve.slice(0, end)
}

/** Every enemy variant that the app can offer, and those that it can't. */
export function getEnemyTable(): {
  table: EnemyTable
  leftOut: LeftOutEnemy[]
} {
  const leftOut: LeftOutEnemy[] = []
  let defCurve: number[] | undefined
  const values = new Map<string, number>()
  const enemies = new Map<string, EnemyTable['enemies'][number]>()
  for (const {
    Id: monsterId,
    Name: name,
    MonsterInfo,
  } of getMonstersDetailedJSONData())
    for (const [id, { Tag, Stats, Curves }] of Object.entries(MonsterInfo)) {
      const variantId = Number(id)
      const row = toValues(Stats)
      const curve = Curves?.Defence
      const leaveOut = (reason: LeftOutEnemy['reason']) =>
        leftOut.push({ monsterId, variantId, name, reason })
      if (isPlaceholder(name)) {
        leaveOut('placeholder name')
        continue
      }
      // Enemies of the turn-based board game have 0 DEF and no other values.
      if (!row?.[0] || !curve) {
        leaveOut('incomplete values')
        continue
      }
      // All variants of 3.4 share one curve in 1/100, so the table has one.
      const variantCurve = growth(curve)
      defCurve ??= variantCurve
      if (curve.Ratio !== 100 || `${variantCurve}` !== `${defCurve}`) {
        leaveOut('another DEF curve')
        continue
      }
      const signature = JSON.stringify(row)
      if (!values.has(signature)) values.set(signature, values.size)
      const enemy = enemies.get(name) ?? [name, 0, []]
      enemies.set(name, enemy)
      if (Tag?.some((tag) => bossTags.includes(tag))) enemy[1] = 1
      enemy[2].push([monsterId, variantId, values.get(signature)!])
    }
  return {
    table: {
      defCurve: defCurve ?? [],
      values: [...values.keys()].map((row) => JSON.parse(row)),
      // Not by locale, which can differ between machines.
      enemies: [...enemies.values()].sort(([a], [b]) => (a < b ? -1 : 1)),
    },
    leftOut,
  }
}

/** One enemy or set of values per line, so that an update is easy to review. */
export function serializeEnemyTable(table: EnemyTable) {
  const { defCurve, values, enemies } = table
  const lines = (rows: readonly unknown[]) =>
    `[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]`
  return `{
"defCurve": ${JSON.stringify(defCurve)},
"values": ${lines(values)},
"enemies": ${lines(enemies)}
}
`
}
