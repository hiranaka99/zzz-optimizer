import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { listedTargetValue } from '../char/listedTargetValue'
import type { SquadMember } from '../char/testSquad'
import { squadCalculator } from '../char/testSquad'
import { enemyAnomalies } from '../common/anomaly'
import {
  conditionalEntries,
  type DamageType,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { characterId, defGain, resGain, windswept } from './testIgnoreTable'

/** Damage of a hit with `stats` on every member, over the same hit without */
function gain(
  members: readonly SquadMember[],
  stats: TagMapNodeEntries,
  extra: TagMapNodeEntries = []
) {
  const calc = (stats: TagMapNodeEntries) =>
    squadCalculator(
      members.map((member) => ({ ...member, stats })),
      extra,
      'nonCrit'
    )
  const off = calc([])
  const on = calc(stats)
  return (key: CharacterKey, name: string) => {
    const before = listedTargetValue(off, key, name)
    expect(before, `${key} ${name}`).toBeGreaterThan(0)
    return listedTargetValue(on, key, name) / before
  }
}

const directRes = ownBuff.combat.direct_resIgn_.add(0.2)
const directDef = ownBuff.combat.direct_defIgn_.add(0.3)
const directStun = ownBuff.combat.direct_stun_.add(0.2)
/** `directStun` on the 150% of `squadCalculator`'s enemy while Stunned */
const stunGain = 1.7 / 1.5
const stunnedFor = (members: readonly SquadMember[]) =>
  members.map(({ key }) =>
    conditionalEntries('enemy', key, null)('isStunned', 1)
  )

it.each([
  ['Billy', 'standardDmgInst', defGain(0.3)],
  ['Claret', 'sharpDmgInst', defGain(0.3)],
  // Sheer DMG has no DEF Multiplier
  ['Yixuan', 'sheerDmgInst', 1],
  // An Aftershock
  ['Pulchra', 'SpecialAttackRendingClawNightmareShadow_0', defGain(0.3)],
] as const)('raises %s’s %s', (key, name, defIgnored) => {
  expect(gain([{ key }], [directRes])(key, name)).toBeCloseTo(resGain(0.2), 8)
  expect(gain([{ key }], [directDef])(key, name)).toBeCloseTo(defIgnored, 8)
  expect(
    gain([{ key }], [directStun], stunnedFor([{ key }]))(key, name)
  ).toBeCloseTo(stunGain, 8)
  // Not Stunned
  expect(gain([{ key }], [directStun])(key, name)).toBeCloseTo(1, 8)
})

it('adds to the shared ignores', () => {
  const { combat } = ownBuff
  const both = gain(
    [{ key: 'Claret' }],
    [
      directRes,
      combat.resIgn_.add(0.1),
      directDef,
      combat.defIgn_.add(0.1),
      combat.sharp_defIgn_.add(0.2),
    ]
  )
  expect(both('Claret', 'sharpDmgInst')).toBeCloseTo(
    resGain(0.3) * defGain(0.6),
    8
  )
})

it('takes attribute and damage type scopes', () => {
  const { direct_resIgn_, direct_defIgn_ } = ownBuff.combat
  const hits = (stats: TagMapNodeEntries) => {
    const ratio = gain([{ key: 'Velina' }, { key: 'Anby' }], stats)
    return [
      ratio('Velina', 'standardDmgInst'),
      ratio('Anby', 'standardDmgInst'),
      ratio('Anby', 'BasicAttackTurboVolt_0'), // Physical
    ]
  }
  const basic: DamageType = 'basic'
  for (const [stats, expected] of [
    [[direct_resIgn_.wind.add(0.2)], [resGain(0.2), 1, 1]],
    [[direct_defIgn_.electric.add(0.3)], [1, defGain(0.3), 1]],
    [direct_resIgn_.addWithDmgType(basic, 0.2), [1, 1, resGain(0.2)]],
    [direct_defIgn_.addWithDmgType(basic, 0.3), [1, 1, defGain(0.3)]],
  ] as const) {
    const ratios = hits([...stats])
    ratios.forEach((ratio, i) => {
      expect(ratio, `hit ${i}`).toBeCloseTo(expected[i], 8)
    })
  }
})

// Every kind of Anomaly damage, including the two that build their own formula
// (Aria's Abloom, Luminize) and Vortex, which reads its owner's RES Multiplier
it.each<{
  kinds: string
  squad: SquadMember[]
  extra?: TagMapNodeEntries
  hits: (readonly [CharacterKey, string])[]
}>([
  {
    kinds: 'Windswept, Wind Disorder, Vortex and Wind Abloom',
    squad: [
      {
        key: 'Velina',
        conds: { windAbloom: 2, vortexContributor: characterId('Burnice') },
      },
      { key: 'Burnice' },
    ],
    extra: [windswept],
    hits: [
      ['Velina', 'anomalyDmgInst'],
      ['Velina', 'disorderDmgInst_wind'],
      ['Velina', 'vortexDmgInst_fire'],
      ['Velina', 'windAbloomDmg'],
      ['Burnice', 'vortexDmgInst_fire'],
    ],
  },
  {
    kinds: 'Abloom and Lightning Surge',
    squad: [
      { key: 'Phoenix', conds: { ultAbloom: 1 } },
      { key: 'Kafka', mindscape: 6 },
    ],
    hits: [
      ['Phoenix', 'ultAbloomDmg'],
      ['Kafka', 'exSpecial_lightningSurge_dmg'],
    ],
  },
  {
    kinds: 'Aria’s Abloom',
    squad: [
      { key: 'Aria', conds: { abloomContributor: characterId('Burnice') } },
      { key: 'Burnice' },
    ],
    hits: [['Aria', 'perfectPitchAbloomDmg']],
  },
  {
    kinds: 'Genesis Flare and its Vortex and Polarity Disorder',
    squad: [
      { key: 'Sunbringer' },
      { key: 'NangongYu', mindscape: 2 },
      { key: 'Kafka' },
    ],
    extra: [
      conditionalEntries(
        'anomaly',
        'NangongYu',
        null
      )('enemyAnomaly', enemyAnomalies.indexOf('genesisFlare') + 1),
    ],
    hits: [
      ['Sunbringer', 'anomalyDmgInst'],
      ['Sunbringer', 'vortexDmgInst_fire'],
      ['NangongYu', 'polarityDisorder_dmg'],
      ['Kafka', 'basic_polarityDisorder_dmg'],
    ],
  },
  {
    kinds: 'Luminize',
    squad: [
      {
        key: 'Remielle',
        mindscape: 1,
        conds: { voidflareContributor: characterId('Burnice') },
      },
      { key: 'Burnice' },
    ],
    hits: [
      ['Remielle', 'ult_luminize_dmg'],
      ['Remielle', 'ult_specialLuminize_dmg'],
      ['Remielle', 'ult_fullStoreLuminize_dmg'],
    ],
  },
])('leaves $kinds to the shared ignores', ({ squad, extra = [], hits }) => {
  const direct = gain(squad, [directRes, directDef], extra)
  const stun = gain(squad, [directStun], [...extra, ...stunnedFor(squad)])
  const res = gain(squad, [ownBuff.combat.resIgn_.add(0.2)], extra)
  const def = gain(squad, [ownBuff.combat.defIgn_.add(0.3)], extra)
  for (const [key, name] of hits) {
    expect(direct(key, name), name).toBeCloseTo(1, 8)
    expect(stun(key, name), name).toBeCloseTo(1, 8)
    // The shared ignores, which players also add as bonus stats, still apply
    expect(res(key, name), name).toBeGreaterThan(1.1)
    expect(def(key, name), name).toBeGreaterThan(1.1)
  }
})

// Miyabi's M4 raises Frostburn - Break in `OnHitOther`, the direct hook, so
// the hit is direct. `Miyabi.core.test.ts` keeps Anomaly DMG bonuses off it.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/UnagiAbility/Unagi_Talent_03.json#L12-L26
it('treats Frostburn - Break as a direct hit', () => {
  const ratio = gain([{ key: 'Miyabi' }], [directRes, directDef])
  expect(ratio('Miyabi', 'core_frostburnBreak_dmg')).toBeCloseTo(
    resGain(0.2) * defGain(0.3),
    8
  )
  const stun = gain(
    [{ key: 'Miyabi' }],
    [directStun],
    stunnedFor([{ key: 'Miyabi' }])
  )
  expect(stun('Miyabi', 'core_frostburnBreak_dmg')).toBeCloseTo(stunGain, 8)
})
