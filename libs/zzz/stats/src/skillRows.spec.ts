import { nameToKey } from '@genshin-optimizer/common/util'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  getCharactersDetailedJSONData,
  hakushinSkillMap,
} from '@genshin-optimizer/zzz/dm'
import type { SkillHit } from './char'
import { getCharactersData } from './executors/gen-stats/src/characterData'
import jane from './mappedStats/char/maps/Jane'
import soldier0Anby from './mappedStats/char/maps/Soldier0Anby'

const characters = getCharactersData()

const fields = [
  'DamagePercentage',
  'DamagePercentageGrowth',
  'StunRatio',
  'StunRatioGrowth',
  'AttributeInfliction',
] as const
const values = (hit: SkillHit) => fields.map((field) => hit[field])

// 3.4 HakushinData c89ce79, character/1341.json, rows 1341014 and 1341023.
it('sums the skills of a combined row and keeps each part', () => {
  const [ultimate] = characters.Zhao.skillParams.chain['UltimateBunnyBarrage']
  expect(values(ultimate)).toEqual([21.873, 1.989, 2.017, 0.093, 183.36])
  expect(ultimate.parts?.map(values)).toEqual([
    [17.498, 1.591, 1.614, 0.074, 146.66],
    [4.375, 0.398, 0.403, 0.019, 36.7],
  ])
})

// Rows 1261007 (Potential Lv. 0) and 1261030 (Lv. 1+) of Basic Attack: Salchow
// Jump, and rows 1381003 and 1381022 of Basic Attack: Penetrating Shock. 3.4
// HakushinData c89ce79, character/1261.json and character/1381.json.
it.each([
  [
    'generated',
    characters.Jane.skillParams.basic,
    characters.Soldier0Anby.skillParams.basic,
  ],
  ['mapped', jane.basic, soldier0Anby.basic],
])('keeps both versions of a replaced hit in the %s stats', (_, jane, anby) => {
  for (const { hits, replaced, enhanced, potential0 } of [
    {
      hits: jane['BasicAttackSalchowJump'],
      replaced: 0,
      enhanced: [4.821, 0.439, 3.227, 0.147, 365.76],
      potential0: [3.008, 0.274, 2.292, 0.105, 273.4],
    },
    {
      hits: anby['BasicAttackPenetratingShock'],
      replaced: 2,
      enhanced: [1.001, 0.091, 0.77, 0.035, 69.99],
      potential0: [0.801, 0.073, 0.719, 0.033, 65.27],
    },
  ]) {
    expect(values(hits[replaced])).toEqual(enhanced)
    expect(hits.map((hit) => hit.potential0 && values(hit.potential0))).toEqual(
      hits.map((_, i) => (i === replaced ? potential0 : undefined))
    )
  }
})

it('rejects a Potential Lv. 0 hit without a Lv. 1+ counterpart', () => {
  const raw = structuredClone(getCharactersDetailedJSONData())
  const salchow = raw.Jane.skills.Basic.Description.find(
    ({ Name, Param }) => Name === 'Basic Attack: Salchow Jump' && Param
  )!
  salchow.Param = salchow.Param!.filter(
    ({ Potential }) => !Potential.length || Potential.includes(0)
  )
  expect(() => getCharactersData(raw)).toThrow(
    'Jane: Basic Attack: Salchow Jump: no Potential Lv. 1+ hit for "Consecutive Attack"'
  )
})

it.each(['', ' ', '-'])('skips an ability named "%s" without rows', (Name) => {
  const raw = structuredClone(getCharactersDetailedJSONData())
  raw.Anby.skills.Special.Description.push(
    { Name, Param: [], Potential: [] },
    { Name, Desc: '', Potential: [] }
  )
  expect(getCharactersData(raw).Anby.skillParams).toEqual(
    characters.Anby.skillParams
  )
})

it.each([[[]], [[0]]])(
  'rejects an unnamed ability with rows at Potential %j',
  (Potential) => {
    const raw = structuredClone(getCharactersDetailedJSONData())
    const { Description } = raw.Anby.skills.Special
    const { Param } = Description.find(({ Param }) => Param?.length)!
    Description.push({ Name: '', Param, Potential })
    expect(() => getCharactersData(raw)).toThrow(
      'Anby: Special: unnamed ability with parameters'
    )
  }
)

/** The value of an in-game expression, worked out as plain arithmetic. */
function evaluate(
  text: string,
  value: (skillId: string, prop: string) => number
) {
  const arithmetic = text
    .replace(/\{\s*Skill:\s*(\d+)\s*,\s*Prop:\s*(\d+)\s*\}/g, (_, id, prop) =>
      String(value(id, prop))
    )
    .replaceAll('{', '(')
    .replaceAll('}', ')')
  if (!/^[\d\s.+*/()]+$/.test(arithmetic))
    throw new Error(`Unexpected expression ${text}`)
  return new Function(`return ${arithmetic}`)() as number
}

// Check each expression against a matching hit. This does not check the
// exact number or order of hits, or the Potential Lv. 0 replacements tested above.
// The game shows only DMG and Daze. As in characterData.ts, we assume
// Anomaly Buildup follows the same expression.
it.each(allCharacterKeys)(
  'matches DMG, Daze and Anomaly Buildup for every skill row of %s',
  (key) => {
    const { skills } = getCharactersDetailedJSONData()[key]
    const missing: string[] = []
    for (const [skill, { Description }] of Object.entries(skills))
      for (const { Name, Param, Potential } of Description) {
        if (Potential.includes(0) || !Param?.length) continue
        // Left out of the generated stats on purpose
        if (key === 'Nicole' && Name === 'Dash Attack: Do As I Please') continue
        const hits =
          characters[key].skillParams[
            hakushinSkillMap[skill as keyof typeof skills]
          ][nameToKey(Name)]
        // DMG and Daze can describe the same hit. Within either list, two
        // equal rows (e.g. Interlude) must still match two distinct hits.
        const dmg = hits.slice()
        const daze = hits.slice()
        for (const { Name: row, Desc, Param: data, Potential } of Param) {
          if (Potential.includes(0) || !Object.keys(data ?? {}).length) continue
          const candidates = /Prop:\s*1002/.test(Desc) ? daze : dmg
          const expected = fields.map((field) =>
            evaluate(Desc, (skillId) => data![skillId][field])
          )
          const index = candidates.findIndex((hit) =>
            fields.every(
              (field, i) => Math.abs(hit[field] - expected[i]) < 1e-10
            )
          )
          if (index < 0) missing.push(`${Name} / ${row}`)
          else candidates.splice(index, 1)
        }
      }
    expect(missing).toEqual([])
  }
)
