import { compileTagMapValues } from '@genshin-optimizer/pando/engine'
import type {
  CharacterKey,
  DiscSetKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  discTagMapNodeEntries,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
} from '..'
import { Calculator } from '../calculator'
import { conditionals } from '../meta'
import { data, keys, values } from '.'
import {
  conditionalEntries,
  enemyDebuff,
  own,
  ownBuff,
  type Read,
  type TagMapNodeEntries,
} from './util'

Object.assign(values, compileTagMapValues(keys, data))

type GearKey = DiscSetKey | WengineKey
type Wearer = {
  key: CharacterKey
  /** Settings of the gear, by name. Left out, each is on at its maximum */
  conds?: Record<string, number>
  crit_?: number
}

const isWengine = (gear: GearKey): gear is WengineKey =>
  (allWengineKeys as readonly string[]).includes(gear)

function gearConds(gear: GearKey, conds?: Wearer['conds']) {
  if (conds) return Object.entries(conds)
  return Object.values(
    conditionals[gear] as Record<string, { name: string; max?: number }>
  ).map(({ name, max }) => [name, max ?? 1] as const)
}

/** Billy, who doesn't wear `gear`, in a squad with its `wearers` */
function squadWearing(gear: GearKey, wearers: readonly Wearer[]) {
  const members = [...wearers.map(({ key }) => key), 'Billy'] as CharacterKey[]
  const entries: TagMapNodeEntries = [
    ...teamData(members),
    ...members.flatMap((key) => {
      const wearer = wearers.find((wearer) => wearer.key === key)
      return withMember(
        key,
        ...charTagMapNodeEntries({
          level: 60,
          promotion: 5,
          key,
          mindscape: 0,
          potential: 0,
          basic: 0,
          dodge: 0,
          special: 0,
          assist: 0,
          chain: 0,
          core: 0,
        }),
        ownBuff.initial.crit_.add(wearer?.crit_ ?? 0),
        ...(!wearer
          ? []
          : isWengine(gear)
            ? wengineTagMapNodeEntries({
                key: gear,
                level: 60,
                modification: 5,
                phase: 1,
              })
            : discTagMapNodeEntries({}, { [gear]: 4 }))
      )
    }),
    ...wearers.flatMap(({ key, conds }) =>
      gearConds(gear, conds).map(([name, value]) =>
        conditionalEntries(gear, key, null)(name, value)
      )
    ),
  ]
  const calc = new Calculator(keys, values, compileTagMapValues(keys, entries))
  return (read: Read, member: CharacterKey = 'Billy') =>
    calc.withTag({ src: member, dst: member }).compute(read).val
}

const stun = ['Koleda', 'Lighter'] as const // Both Fire, for Chief Sidekick
const support = ['Nicole', 'Lucy'] as const
const anomaly = ['Piper', 'Grace'] as const
const defense = ['Ben', 'Caesar'] as const

// Phase 1 values, ZZZ 3.4: dm-localization/assets/locales/en/{disc,wengine}_*_gen.json.
// Each text says that the effect doesn't stack ("Passive effects of the same name do
// not stack") or that "Only one instance of this effect can exist in the same squad".
// Freedom Blues says so only for wearers of the same Attribute, which the sheet
// doesn't tell apart (FreedomBlues.ts).
const { combat } = own
const squadEffects: [
  GearKey,
  readonly [CharacterKey, CharacterKey],
  [string, Read, number][],
][] = [
  ['AstralVoice', support, [['DMG', combat.common_dmg_, 0.24]]],
  ['BunnyInWonderland', defense, [['DMG', combat.common_dmg_, 0.18]]],
  ['KingOfTheSummit', stun, [['CRIT DMG', combat.crit_dmg_, 0.15]]],
  ['MoonlightLullaby', support, [['DMG', combat.common_dmg_, 0.18]]],
  ['ProtoPunk', defense, [['DMG', combat.common_dmg_, 0.15]]],
  ['SwingJazz', support, [['DMG', combat.common_dmg_, 0.15]]],
  [
    'FreedomBlues',
    anomaly,
    [['Anomaly Buildup RES', enemyDebuff.common.anomBuildupRes_, -0.2]],
  ],
  ['BashfulDemon', support, [['ATK', combat.atk_, 0.08]]],
  [
    'BlazingLaurel',
    stun,
    [
      ['Ice CRIT DMG', combat.crit_dmg_.ice, 0.3],
      ['Fire CRIT DMG', combat.crit_dmg_.fire, 0.3],
    ],
  ],
  ['ChiefSidekick', stun, [['DMG', combat.common_dmg_, 0.25]]],
  [
    'DreamlitHearth',
    support,
    [
      ['DMG', combat.common_dmg_, 0.25],
      ['HP', combat.hp_, 0.15],
    ],
  ],
  ['ElegantVanity', support, [['DMG', combat.common_dmg_, 0.2]]],
  [
    'HalfSugarBunny',
    defense,
    [
      ['ATK', combat.atk_, 0.1],
      ['HP', combat.hp_, 0.1],
    ],
  ],
  ['IceJadeTeapot', stun, [['DMG', combat.common_dmg_, 0.2]]],
  ['KaboomTheCannon', support, [['ATK', combat.atk_, 0.1]]],
  [
    'Metanukimorphosis',
    support,
    [['Anomaly Proficiency', combat.anomProf, 60]],
  ],
  ['NeonFantasies', stun, [['DMG', combat.common_dmg_, 0.3]]],
  ['ReverbMarkI', support, [['Impact', combat.impact_, 0.08]]],
  [
    'ReverbMarkII',
    support,
    [
      ['Anomaly Mastery', combat.anomMas, 10],
      ['Anomaly Proficiency', combat.anomProf, 10],
    ],
  ],
  ['ReverbMarkIII', support, [['ATK', combat.atk_, 0.08]]],
  ['SpectralGaze', stun, [['DEF reduction', enemyDebuff.common.defRed_, 0.25]]],
  ['SpringEmbrace', defense, [['Energy Regen', combat.enerRegen_, 0.1]]],
  ['TheVault', support, [['DMG', combat.common_dmg_, 0.15]]],
  [
    'Thoughtbop',
    support,
    [
      ['DMG', combat.common_dmg_, 0.25],
      ['ATK', combat.atk_, 0.1],
    ],
  ],
  [
    'TusksOfFury',
    defense,
    [
      ['DMG', combat.common_dmg_, 0.18],
      ['Daze', combat.dazeInc_, 0.12],
    ],
  ],
  ['UnfetteredGameBall', support, [['CRIT Rate', combat.crit_, 0.12]]],
  ['WeepingCradle', support, [['DMG', combat.common_dmg_, 0.202]]],
  ['YesterdayCalls', stun, [['CRIT DMG', combat.crit_dmg_, 0.3]]],
]

describe('squad effects that do not stack', () => {
  it.each(squadEffects)(
    '%s counts once with two wearers',
    (gear, [first, second], effects) => {
      const none = squadWearing(gear, [])
      const one = squadWearing(gear, [{ key: first }])
      const two = squadWearing(gear, [{ key: first }, { key: second }])
      for (const [name, read, value] of effects) {
        const base = none(read)
        expect(one(read) - base, `${name}, one wearer`).toBeCloseTo(value, 8)
        // Every member gets it, wearers included
        expect(two(read) - base, `${name}, two wearers`).toBeCloseTo(value, 8)
      }
    }
  )

  // The bonus for 50% CRIT Rate is a buff of its own in the game (KingOfTheSummit.ts)
  it.each([
    [0, 0, 0.15],
    [0.5, 0, 0.3],
    [0, 0.5, 0.3],
    [0.5, 0.5, 0.3],
  ])(
    'KingOfTheSummit on wearers with +%d and +%d CRIT Rate gives %d CRIT DMG',
    (first, second, value) => {
      const wearing = (conds?: Record<string, number>) =>
        squadWearing('KingOfTheSummit', [
          { key: 'Koleda', crit_: first, conds },
          { key: 'Lighter', crit_: second, conds },
        ])(combat.crit_dmg_)
      expect(wearing() - wearing({})).toBeCloseTo(value, 8)
    }
  )

  it('counts the wearer who triggered it, whatever their place in the squad', () => {
    for (const [first, second] of [
      [1, 0],
      [0, 1],
    ])
      expect(
        squadWearing('SwingJazz', [
          { key: 'Nicole', conds: { chain_or_ult: first } },
          { key: 'Lucy', conds: { chain_or_ult: second } },
        ])(combat.common_dmg_)
      ).toBeCloseTo(0.15, 8)
  })

  // Phase 1 values from the texts above
  it.each([
    ['NeonFantasies', 'Anomaly Proficiency', combat.anomProf, 90 + 60],
    ['SpectralGaze', 'Impact', combat.impact_, 3 * 0.04 + 0.08],
    ['IceJadeTeapot', 'Impact', combat.impact_, 30 * 0.007],
    ['BlazingLaurel', 'Impact', combat.impact_, 0.25],
  ] as const)(
    '%s gives each wearer their own %s',
    (gear, _name, read, value) => {
      const squad = squadWearing(gear, [{ key: 'Koleda' }, { key: 'Lighter' }])
      const bare = squadWearing('SwingJazz', [
        { key: 'Koleda' },
        { key: 'Lighter' },
      ])
      for (const wearer of ['Koleda', 'Lighter'] as const)
        expect(squad(read, wearer) - bare(read, wearer)).toBeCloseTo(value, 8)
      expect(squad(read) - bare(read)).toBeCloseTo(0, 8)
    }
  )
})

// Phase 1 values, ZZZ 3.4: dm-localization/assets/locales/en/{disc,wengine}_*_gen.json.
// Weeping Cradle starts at 10% and gains 1.7% up to 6 times, 20.2% in all (#719).
describe('squad effects reach each wearer and a teammate without the gear', () => {
  const dmg = combat.common_dmg_
  const crit = combat.crit_
  const cradle = ['Rina', 'Nicole'] as const
  it.each<
    [
      GearKey,
      number,
      Record<string, number>,
      readonly [CharacterKey, CharacterKey],
      Read,
    ]
  >([
    ['ProtoPunk', 0.15, { def_assist_or_evasive_assist: 1 }, defense, dmg],
    ['ProtoPunk', 0, {}, defense, dmg],
    ['UnfetteredGameBall', 0.12, { anomaly_counter: 1 }, support, crit],
    ['UnfetteredGameBall', 0, {}, support, crit],
    ['WeepingCradle', 0.1, { attack: 1 }, cradle, dmg],
    ['WeepingCradle', 0.202, { attack: 1, stacks: 6 }, cradle, dmg],
    ['WeepingCradle', 0, { stacks: 6 }, cradle, dmg],
  ])('%s gives %d with %o', (gear, value, conds, pair, read) => {
    for (const wearers of [pair.slice(0, 1), pair]) {
      // Swing Jazz with its setting off gives no DMG or CRIT Rate
      const bare = squadWearing(
        'SwingJazz',
        wearers.map((key) => ({ key, conds: {} }))
      )
      const squad = squadWearing(
        gear,
        wearers.map((key) => ({ key, conds }))
      )
      for (const member of [...wearers, 'Billy'] as const)
        expect(
          squad(read, member) - bare(read, member),
          `${member}, ${wearers.length} wearers`
        ).toBeCloseTo(value, 8)
    }
  })
})
