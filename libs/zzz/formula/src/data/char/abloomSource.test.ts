import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import {
  conditionalEntries,
  type FormulaRef,
  moveCombinedAbloomTarget,
  type TagMapNodeEntries,
} from '../..'
import { listedTargetValue } from './listedTargetValue'
import { characterId, type SquadMember, squadCalculator } from './testSquad'

// #404. Before the split, one hit summed all active Abloom sources.
function migrate(
  members: SquadMember[],
  extra: TagMapNodeEntries = [],
  saved?: FormulaRef
) {
  const keys = members.map(({ key }) => key)
  const calc = squadCalculator(
    members.map((member) => ({ ...member, potential: 1 })),
    extra
  )
  const ref = moveCombinedAbloomTarget(
    saved ?? { sheet: keys[0], name: 'abloomDmgInst', dim: 'anomalyDmg' },
    calc,
    keys
  )
  if (ref) expect(listedTargetValue(calc, keys[0], ref.name)).toBeGreaterThan(0)
  return ref
}

const hit = (sheet: CharacterKey, name: string) => ({
  sheet,
  name,
  dim: 'anomalyDmg',
})
const piper = { key: 'Piper' } as const
const roxy = { key: 'Roxy' } as const
const vivian = { key: 'Vivian', conds: { abloom: 1 } } as const
const burnice = { key: 'Burnice', conds: { abloom: 1 } } as const
const phoenix = { key: 'Phoenix', conds: { basicAbloom: 1 } } as const
const both = {
  key: 'Phoenix',
  conds: { basicAbloom: 1, ultAbloom: 1 },
} as const
const basic = hit('Phoenix', 'basicAbloomDmg')
const velina = {
  key: 'Velina',
  conds: { windAbloom: 1, windContributor: characterId('Velina') },
} as const
const windswept = [
  conditionalEntries('anomaly', 'Velina', null)('windswept', 1),
]
const aria = {
  key: 'Aria',
  conds: { abloomContributor: characterId('Aria') },
} as const

it.each<[string, SquadMember[], FormulaRef | undefined, TagMapNodeEntries?]>([
  ['one source', [piper, phoenix], basic],
  [
    'the main Agent’s source',
    [burnice, piper],
    hit('Burnice', 'exSpecialAbloomDmg'),
  ],
  [
    'one unlocked source and one locked',
    [
      piper,
      { key: 'Phoenix', mindscape: 3, conds: { ultAbloom: 1, m4Abloom: 1 } },
    ],
    hit('Phoenix', 'ultAbloomDmg'),
  ],
  [
    'Phoenix’s unlocked M4',
    [piper, { key: 'Phoenix', mindscape: 4, conds: { m4Abloom: 1 } }],
    hit('Phoenix', 'm4AbloomDmg'),
  ],
  ['a source beside Velina’s own hit', [velina, phoenix], basic, windswept],
  [
    'a source beside Aria’s own hit',
    [aria, vivian],
    hit('Vivian', 'coreAbloomDmg'),
  ],
  [
    'one remaining source after another owner leaves the squad',
    [{ key: 'Miyabi' }, { key: 'Grace', conds: { abloom: 1 } }],
    hit('Grace', 'grenadeAbloomDmg'),
    [conditionalEntries('Vivian', 'Vivian', null)('abloom', 1)],
  ],
  [
    'no active source',
    [piper, { key: 'Phoenix' }, { key: 'Vivian' }],
    undefined,
  ],
  ['two sources from one Agent', [both], undefined],
  ['two sources from different Agents', [piper, vivian, burnice], undefined],
  [
    'only a locked source',
    [piper, { key: 'Phoenix', mindscape: 3, conds: { m4Abloom: 1 } }],
    undefined,
  ],
  ['an unsupported attribute', [{ key: 'Remielle' }, vivian], undefined],
  ['two Phoenix sources on a Wind Agent', [roxy, vivian, both], undefined],
  ['only Velina’s own hit', [velina, { key: 'Vivian' }], undefined, windswept],
  ['only Aria’s own hit', [aria, { key: 'Vivian' }], undefined],
])(
  'resolves a combined Abloom target with %s',
  (_, members, expected, extra) => {
    expect(migrate(members, extra)).toEqual(expected)
  }
)

// #644 added these Wind shares after the combined target was split.
it.each([
  ['Vivian', 'coreAbloomDmg'],
  ['Burnice', 'exSpecialAbloomDmg'],
  ['Grace', 'grenadeAbloomDmg'],
] as const)(
  'ignores %s’s later Wind share only for the old target',
  (key, name) => {
    const source = { key, conds: { abloom: 1 } }
    expect(migrate([roxy, source])).toBeUndefined()
    expect(migrate([roxy, source, phoenix])).toEqual(basic)
    const saved = hit(key, name)
    expect(migrate([roxy, source, phoenix], [], saved)).toEqual(saved)
  }
)

it.each([
  { owner: velina, name: 'windAbloomDmg', extra: windswept },
  { owner: aria, name: 'perfectPitchAbloomDmg', extra: [] },
])('keeps $name with or without another source', ({ owner, name, extra }) => {
  const saved = { sheet: owner.key, name, dim: 'derivedDmg' }
  expect(migrate([owner], extra, saved)).toEqual(saved)
  expect(migrate([owner, phoenix], extra, saved)).toEqual(saved)
})
