import type { CharacterKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import { squad, squadCalculator } from './char/testSquad'
import { type GearKey, gearEntries } from './testGear'
import { conditionalEntries, type DmgTag, own, type Read } from './util'

/**
 * What `gear` adds to a multiplier of `member`'s hit when its `wearers` have its
 * setting at `value`
 */
function gainWith(
  gear: GearKey,
  setting: string,
  wearers: readonly CharacterKey[],
  teammate: CharacterKey
) {
  const squad = (value: number, equipped = true) =>
    squadCalculator(
      [...wearers, teammate].map((key) => ({
        key,
        stats: equipped && key !== teammate ? gearEntries(gear) : [],
      })),
      wearers.map((key) => conditionalEntries(gear, key, null)(setting, value))
    )
  const without = squad(0, false)
  return (value: number) => {
    const withGear = squad(value)
    return (member: CharacterKey, multiplier: Read, hit: DmgTag = {}) => {
      const [on, off] = [withGear, without].map(
        (calc) =>
          calc
            .withTag({ src: member, dst: member })
            .compute(multiplier.withTag(hit)).val
      )
      return on - off
    }
  }
}

const { dmg_mult_, sheer_mult_, direct_def_mult_ } = own.dmg

// Values are of Phase 1, or of the 4-piece effect, in ZZZ 3.4:
// dm-localization/assets/locales/en/{disc,wengine}_<key>_gen.json

describe('Roaring Furnace', () => {
  // Fire triggers it, and it buffs the DMG of every Attribute
  it.each([
    ['one wearer', ['Koleda']],
    ['two wearers', ['Koleda', 'Lighter']],
  ] as [string, CharacterKey[]][])(
    'with %s raises the whole squad’s DMG by 10 percent per stack',
    (_, wearers) => {
      const at = gainWith('RoaringFurnace', 'chainOrUlt', wearers, 'Billy')
      for (const [stacks, bonus] of [
        [0, 0],
        [1, 0.1],
        [2, 0.2],
      ])
        for (const member of [...wearers, 'Billy'] as const)
          for (const attribute of ['physical', 'fire', 'ice'] as const)
            expect(
              at(stacks)(member, dmg_mult_, { attribute }),
              `${member} ${attribute} at ${stacks}`
            ).toBeCloseTo(bonus, 8)
    }
  )
})

describe('4-piece Yunkui Tales', () => {
  it.each([
    ['one wearer', ['Yixuan']],
    ['two wearers', ['Yixuan', 'Banyue']],
  ] as [string, CharacterKey[]][])(
    'with %s gives each wearer 10 percent Sheer DMG at 3 stacks, and a teammate none',
    (_, wearers) => {
      const at = gainWith(
        'YunkuiTales',
        'uponLaunchExSpecialChainOrUlt',
        wearers,
        'Manato' // Rupture, so deals Sheer DMG too
      )
      for (const [stacks, bonus] of [
        [0, 0],
        [2, 0],
        [3, 0.1],
      ]) {
        const gain = at(stacks)
        for (const wearer of wearers)
          expect(
            gain(wearer, sheer_mult_),
            `${wearer} at ${stacks}`
          ).toBeCloseTo(bonus, 8)
        expect(gain('Manato', sheer_mult_), `at ${stacks}`).toBeCloseTo(0, 8)
      }
    }
  )
})

describe('Bellicose Blaze', () => {
  // A Lv. 60 Agent's DEF Multiplier against the test squad's enemy
  const defMultiplier = (ignored: number) => 794 / (953 * (1 - ignored) + 794)
  const at = gainWith('BellicoseBlaze', 'fire_aftershocks', ['Billy'], 'Corin')
  // Fire Aftershocks trigger it, and it covers every direct hit
  const hits: DmgTag[] = [
    { attribute: 'physical', damageType1: 'basic' },
    { attribute: 'physical', damageType1: 'exSpecial' },
    { attribute: 'fire', damageType1: 'aftershock' },
  ]

  it.each([
    [0, 0],
    [1, 0.15],
    [2, 0.3],
  ])(
    'at %i stacks makes every hit of the wearer ignore %d of DEF, and no hit of a teammate',
    (stacks, ignored) => {
      const gain = at(stacks)
      for (const hit of hits) {
        expect(gain('Billy', direct_def_mult_, hit)).toBeCloseTo(
          defMultiplier(ignored) - defMultiplier(0),
          8
        )
        expect(gain('Corin', direct_def_mult_, hit)).toBeCloseTo(0, 8)
      }
    }
  )
})

describe('Riot Suppressor Mark VI', () => {
  const at = gainWith('RiotSuppressorMarkVI', 'charge', ['ZhuYuan'], 'Nicole')

  it.each([
    ['ether', 'basic', 0.35],
    ['ether', 'dash', 0.35],
    ['ether', 'exSpecial', 0],
    ['physical', 'basic', 0],
    ['physical', 'dash', 0],
  ] as const)(
    'raises the wearer’s %s %s DMG by %d',
    (attribute, damageType1, bonus) => {
      const hit: DmgTag = { attribute, damageType1 }
      expect(at(1)('ZhuYuan', dmg_mult_, hit)).toBeCloseTo(bonus, 8)
      expect(at(1)('Nicole', dmg_mult_, hit)).toBeCloseTo(0, 8)
      expect(at(0)('ZhuYuan', dmg_mult_, hit), 'without Charge').toBeCloseTo(
        0,
        8
      )
    }
  )
})

/**
 * The Energy Regen per second, Energy Generation Rate and DMG Bonus that `gear`
 * with its settings at `conds` gives each member in combat
 */
function combatGains(
  gear: WengineKey,
  phase: 1 | 5,
  [wearer, teammate]: readonly [CharacterKey, CharacterKey],
  conds: Record<string, number>
) {
  const { calc, initial, final } = squad(
    [{ key: wearer, stats: gearEntries(gear, phase) }, { key: teammate }],
    Object.entries(conds).map(([name, value]) =>
      conditionalEntries(gear, wearer, null)(name, value)
    )
  )
  return [wearer, teammate].map((member) => ({
    enerRegen: final(member, 'enerRegen') - initial(member, 'enerRegen'),
    enerGenRate_: final(member, 'enerGenRate_'),
    dmg_: calc
      .withTag({ src: member, dst: member })
      .compute(own.combat.common_dmg_).val,
  }))
}

// Values are of Phase 1 and 5 in ZZZ 3.4 (#772):
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/14121.json#L98
describe('Weeping Cradle', () => {
  it.each([
    [1, 0.6, 0.202],
    [5, 1.2, 0.398],
  ] as const)(
    'at Phase %i gives an off-field wearer %d Energy Regen, whatever its %d DMG Bonus does',
    (phase, enerRegen, dmg_) => {
      for (const offField of [0, 1])
        for (const attack of [0, 1]) {
          const conds = { offField, attack, stacks: 6 }
          const [wearer, teammate] = combatGains(
            'WeepingCradle',
            phase,
            ['Rina', 'Billy'],
            conds
          )
          const name = JSON.stringify(conds)
          expect(wearer.enerRegen, name).toBeCloseTo(offField * enerRegen, 8)
          expect(teammate.enerRegen, name).toBeCloseTo(0, 8)
          for (const member of [wearer, teammate])
            expect(member.dmg_, name).toBeCloseTo(attack * dmg_, 8)
        }
    }
  )
})

// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13103.json#L98
describe('The Vault', () => {
  it.each([
    [1, 0.5, 0.15],
    [5, 0.8, 0.24],
  ] as const)(
    'at Phase %i gives the wearer alone %d Energy Regen, and the squad %d DMG Bonus',
    (phase, enerRegen, dmg_) => {
      for (const ether_hit of [0, 1]) {
        const [wearer, teammate] = combatGains(
          'TheVault',
          phase,
          ['Nicole', 'Billy'],
          { ether_hit }
        )
        const name = `setting at ${ether_hit}`
        expect(wearer.enerRegen, name).toBeCloseTo(ether_hit * enerRegen, 8)
        expect(teammate.enerRegen, name).toBeCloseTo(0, 8)
        for (const member of [wearer, teammate])
          expect(member.dmg_, name).toBeCloseTo(ether_hit * dmg_, 8)
      }
    }
  )
})

// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13101.json#L98
describe('Demara Battery Mark II', () => {
  it.each([
    [1, 0.18],
    [5, 0.275],
  ] as const)(
    'at Phase %i gives the wearer alone %d Energy Generation Rate, and nobody Energy Regen',
    (phase, enerGenRate_) => {
      for (const dodgeCounterOrAssistHit of [0, 1]) {
        const [wearer, teammate] = combatGains(
          'DemaraBatteryMarkII',
          phase,
          ['Anby', 'Billy'],
          { dodgeCounterOrAssistHit }
        )
        const name = `setting at ${dodgeCounterOrAssistHit}`
        expect(wearer.enerGenRate_, name).toBeCloseTo(
          dodgeCounterOrAssistHit * enerGenRate_,
          8
        )
        expect(teammate.enerGenRate_, name).toBeCloseTo(0, 8)
        for (const member of [wearer, teammate])
          expect(member.enerRegen, name).toBeCloseTo(0, 8)
      }
    }
  )
})

// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13011.json#L98
describe('Spring Embrace', () => {
  it.each([
    [1, 0.1],
    [5, 0.16],
  ] as const)(
    'at Phase %i gives the wearer and a teammate %d Energy Generation Rate, and nobody Energy Regen',
    (phase, enerGenRate_) => {
      for (const when_attacked of [0, 1])
        for (const member of combatGains(
          'SpringEmbrace',
          phase,
          ['Ben', 'Billy'],
          { when_attacked }
        )) {
          const name = `setting at ${when_attacked}`
          expect(member.enerGenRate_, name).toBeCloseTo(
            when_attacked * enerGenRate_,
            8
          )
          expect(member.enerRegen, name).toBeCloseTo(0, 8)
        }
    }
  )
})
