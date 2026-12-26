import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allCharacterKeys,
  type CharacterKey,
  type SkillKey,
} from '@genshin-optimizer/zzz/consts'
import type { CharacterDatum, SkillParam } from './char'
import { getCharacterMeta } from './characterMeta'
import { getCharactersData } from './executors/gen-stats/src/characterData'
import pyrois from './mappedStats/char/maps/Pyrois'

const shipped = objKeyMap(
  allCharacterKeys,
  (key): CharacterDatum =>
    JSON.parse(
      readFileSync(join(__dirname, `../Data/Characters/${key}.json`), 'utf8')
    )
)
const mapped = {} as Record<CharacterKey, Groups>
beforeAll(async () => {
  for (const key of allCharacterKeys)
    mapped[key] = (await import(`./mappedStats/char/maps/${key}.ts`)).default
})

type Groups = Partial<Record<SkillKey, Record<string, readonly unknown[]>>>
type Review = {
  skill: `${string}.${SkillKey}.${string}`
  expected: readonly SkillParam[]
  omitted?: boolean
  reason: string
  source: string
}

const disappearingTail: Review = {
  skill: 'Nekomata.dodge.DodgeDisappearingTail',
  expected: [],
  reason: 'Movement only after a Perfect Dodge',
  source:
    'https://github.com/Genshin-Optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L627-L630',
}

function coverageErrors(
  generated: Record<string, { skillParams: Groups }>,
  mapped: Record<string, Groups>,
  reviews: Review[] = []
) {
  const errors: string[] = []
  const pending = new Map<string, Review>()
  for (const review of reviews) {
    if (pending.has(review.skill))
      errors.push(`${review.skill} duplicate review`)
    if (!review.reason.trim() || !review.source.trim())
      errors.push(`${review.skill} undocumented review`)
    pending.set(review.skill, review)
  }
  for (const [agent, { skillParams }] of Object.entries(generated))
    for (const [group, skills] of Object.entries(skillParams))
      for (const [key, params] of Object.entries(skills)) {
        const id = `${agent}.${group}.${key}`
        const mapping = mapped[agent]?.[group]?.[key]
        const review = pending.get(id)
        pending.delete(id)
        if (review && !isDeepStrictEqual(review.expected, params))
          errors.push(`${id} changed parameters`)
        if (review?.omitted) {
          if (mapping !== undefined) errors.push(`${id} already mapped`)
        } else if (!Array.isArray(mapping)) errors.push(`${id} missing mapping`)
        else if (params.length && !mapping.length)
          errors.push(`${id} empty mapping`)
      }
  for (const id of pending.keys()) errors.push(`${id} missing source`)
  return errors
}

it('keeps every roster identity and filter field aligned with the combat tables', () => {
  for (const key of allCharacterKeys) {
    const { id, rarity, attribute, specialty, faction } = shipped[key]
    expect(getCharacterMeta(key), key).toEqual({
      id,
      rarity,
      attribute,
      specialty,
      faction,
    })
  }
})

it('ships the generated stats', () => {
  expect(shipped).toEqual(getCharactersData())
})

it('accounts for every generated skill in the loaded stat maps', () => {
  const errors = coverageErrors(shipped, mapped, [disappearingTail])
  expect(errors.join('\n')).toBe('')
})

it.each([
  ['generated', shipped.Pyrois.skillParams.special],
  ['mapped', pyrois.special],
])(
  'lists only the three named Special Attacks in Pyrois’s %s stats',
  (_, special) => {
    expect(Object.keys(special)).toEqual([
      'SpecialAttackFadingRays',
      'EXSpecialAttackSunsHalo',
      'SpecialAttackAssaultDirective',
    ])
  }
)

it.each(allCharacterKeys)(
  'names every generated and mapped skill of %s',
  (key) => {
    const groups = [
      ...Object.values(shipped[key].skillParams),
      ...Object.values(mapped[key]),
    ]
    expect(groups.flatMap((group) => Object.keys(group))).not.toContain('')
  }
)

it('reports every missing skill, including empty skills and missing groups', () => {
  const generated = {
    A: { skillParams: { dodge: { Step: [], Counter: [{}] } } },
    B: { skillParams: { basic: { Strike: [{}] } } },
  }
  expect(coverageErrors(generated, { A: { basic: { Step: [] } } })).toEqual([
    'A.dodge.Step missing mapping',
    'A.dodge.Counter missing mapping',
    'B.basic.Strike missing mapping',
  ])
})

it('flags an empty mapping when a skill gains parameters', () => {
  const generated = { A: { skillParams: { dodge: { Step: [{}] } } } }
  expect(coverageErrors(generated, { A: { dodge: { Step: [] } } })).toEqual([
    'A.dodge.Step empty mapping',
  ])
})

it('flags new movement parameters even when the map forwards them', () => {
  const skills = { dodge: { DodgeDisappearingTail: [{}] } }
  expect(
    coverageErrors(
      { Nekomata: { skillParams: skills } },
      { Nekomata: skills },
      [disappearingTail]
    )
  ).toEqual(['Nekomata.dodge.DodgeDisappearingTail changed parameters'])
})

const omission: Review = {
  skill: 'A.dodge.Step',
  omitted: true,
  expected: [],
  reason: 'Unmapped movement in the test fixture',
  source: 'fixture/A',
}
const fixture = { A: { skillParams: { dodge: { Step: [] } } } }

it('allows a documented omission only while the generated skill is unmapped', () => {
  expect(coverageErrors(fixture, {}, [omission])).toEqual([])
  const changed = { A: { skillParams: { dodge: { Step: [{}] } } } }
  expect(coverageErrors(changed, {}, [omission])).toEqual([
    'A.dodge.Step changed parameters',
  ])
  expect(
    coverageErrors(fixture, { A: fixture.A.skillParams }, [omission])
  ).toEqual(['A.dodge.Step already mapped'])
})

it('rejects stale and wildcard omissions that match no exact generated tuple', () => {
  expect(coverageErrors({}, {}, [omission])).toEqual([
    'A.dodge.Step missing source',
  ])
  expect(
    coverageErrors(fixture, {}, [{ ...omission, skill: 'A.dodge.*' }])
  ).toEqual(['A.dodge.Step missing mapping', 'A.dodge.* missing source'])
})

it('rejects duplicate or undocumented omissions', () => {
  expect(coverageErrors(fixture, {}, [omission, omission])).toEqual([
    'A.dodge.Step duplicate review',
  ])
  for (const field of ['reason', 'source'])
    expect(
      coverageErrors(fixture, {}, [{ ...omission, [field]: ' ' }])
    ).toEqual(['A.dodge.Step undocumented review'])
})
