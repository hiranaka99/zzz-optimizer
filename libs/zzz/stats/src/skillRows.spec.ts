import { nameToKey } from '@genshin-optimizer/common/util'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  getCharactersDetailedJSONData,
  hakushinSkillMap,
} from '@genshin-optimizer/zzz/dm'
import { getCharactersData } from './executors/gen-stats/src/characterData'
import { allStats, mappedStats, type SkillHit, type SkillParam } from './index'

const characters = getCharactersData()
const { Lucy, Piper, Soukaku, Trigger, YeShunguang, Zhao } = characters

/** [DMG Lv. 1, DMG growth, Daze Lv. 1, Daze growth, Anomaly Buildup] */
type Values = [number, number, number, number, number]
const values = (hit: SkillHit): Values => [
  hit.DamagePercentage,
  hit.DamagePercentageGrowth,
  hit.StunRatio,
  hit.StunRatioGrowth,
  hit.AttributeInfliction,
]

// Rows and raw values from 3.4 HakushinData c89ce79, character/<id>.json. The
// game shows no Anomaly Buildup: it is assumed to follow the row's expression.
it.each<[string, SkillParam[], Values[]]>([
  [
    'half of 1281010 for one Engine Spin',
    Piper.skillParams.special['EXSpecialAttackEngineSpin'],
    [[0.9355, 0.0855, 0.548, 0.025, 80.625]],
  ],
  [
    'half of 1131011 for one Fanning Mosquitoes attack',
    Soukaku.skillParams.special['EXSpecialAttackFanningMosquitoes'],
    [
      [1.312, 0.1195, 1.129, 0.0515, 122.035],
      [1.021, 0.093, 0.879, 0.04, 94.91],
    ],
  ],
  [
    'two shots for Harmonizing Shot',
    Trigger.skillParams.basic['BasicAttackHarmonizingShot'],
    [[0.958, 0.088, 0.718, 0.034, 21.72]],
  ],
  [
    'three shots for Harmonizing Shot - Tartarus',
    Trigger.skillParams.basic['BasicAttackHarmonizingShotTartarus'],
    [
      [0.678, 0.063, 0.51, 0.024, 61.47],
      [0.452, 0.042, 0.34, 0.016, 40.98],
    ],
  ],
  [
    'one and six Sword Force for Soaring Light',
    YeShunguang.skillParams.special[
      'EXSpecialAttackEnlightenedMindSoaringLight'
    ],
    [
      [
        1.76333333333, 0.160333333333, 0.180333333333, 0.00833333333333,
        32.7766666667,
      ],
      [10.58, 0.962, 1.082, 0.05, 196.66],
    ],
  ],
  [
    'one of seven blades for Cloudstream Sword Will',
    YeShunguang.skillParams.basic['BasicAttackCloudstreamSwordWill'],
    [[0.166714285714, 0.0152857142857, 0.0524285714286, 0.00242857142857, 0]],
  ],
  [
    'the full skill when a row divides and multiplies by the same number',
    Lucy.skillParams.chain['ChainAttackGrandSlam'],
    [[4.924, 0.448, 0.934, 0.043, 292.8]],
  ],
])('takes %s', (_, hits, expected) => {
  expect(hits.map(values)).toEqual(expected)
})

it('sums the skills of a combined row and keeps each part', () => {
  const [ultimate] = Zhao.skillParams.chain['UltimateBunnyBarrage']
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
  ['mapped', mappedStats.char.Jane.basic, mappedStats.char.Soldier0Anby.basic],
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

it.each(allCharacterKeys)(
  'matches every DMG and Daze row on the in-game skill screen of %s',
  (key) => {
    const { skills } = getCharactersDetailedJSONData()[key]
    const missing: string[] = []
    for (const [skill, { Description }] of Object.entries(skills))
      for (const { Name, Param, Potential } of Description) {
        if (Potential.includes(0)) continue
        // Left out of the generated stats on purpose
        if (key === 'Nicole' && Name === 'Dash Attack: Do As I Please') continue
        const hits =
          characters[key].skillParams[
            hakushinSkillMap[skill as keyof typeof skills]
          ][nameToKey(Name)]
        for (const { Name: row, Desc, Param: data, Potential } of Param ?? []) {
          if (Potential.includes(0) || !Object.keys(data ?? {}).length) continue
          const daze = Desc.includes('Prop:1002')
          const [base, growth] = (
            daze
              ? (['StunRatio', 'StunRatioGrowth'] as const)
              : (['DamagePercentage', 'DamagePercentageGrowth'] as const)
          ).map((field) => [
            field,
            evaluate(Desc, (skillId) => data![skillId][field]),
          ]) as [keyof SkillHit, number][]
          // Perfect Pitch keeps the coordinated hit apart, since it is tagged
          // differently after each charge. See ariaM6.spec.ts.
          const sums =
            key === 'Aria' && row.includes('(Coordinated)')
              ? hits.flatMap((hit, i) =>
                  hits.slice(i + 1).map((other) => ({
                    [base[0]]: hit[base[0]] + other[base[0]],
                    [growth[0]]: hit[growth[0]] + other[growth[0]],
                  }))
                )
              : hits
          if (
            !sums.some((hit) =>
              [base, growth].every(
                ([field, value]) =>
                  Math.abs((hit as SkillHit)[field] - value) < 1e-10
              )
            )
          )
            missing.push(`${Name} / ${row}`)
        }
      }
    expect(missing).toEqual([])
  }
)

it('ships the generated rows', () => {
  expect(allStats.char).toEqual(characters)
})
