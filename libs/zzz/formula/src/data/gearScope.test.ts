import type {
  CharacterKey,
  DiscSetKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { discTagMapNodeEntries, wengineTagMapNodeEntries } from '..'
import { squadCalculator } from './char/testSquad'
import { conditionalEntries, type DmgTag, own, type Read } from './util'

type GearKey = DiscSetKey | WengineKey

const isWengine = (gear: GearKey): gear is WengineKey =>
  (allWengineKeys as readonly string[]).includes(gear)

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
        stats:
          !equipped || key === teammate
            ? []
            : isWengine(gear)
              ? wengineTagMapNodeEntries({
                  key: gear,
                  level: 60,
                  modification: 5,
                  phase: 1,
                })
              : discTagMapNodeEntries({}, { [gear]: 4 }),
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
