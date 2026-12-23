import {
  conditionalEntries,
  enemy,
  enemyDebuff,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import {
  expectEnhancedFlatDmg,
  expectExistingResultsUnchanged,
} from './testEnhancedAttacks'
import { squad } from './testSquad'

const key = 'Nekomata'
const phantom = 'DodgeCounterPhantomClaws_0'
const fluffy = 'DodgeCounterFluffyPiercingClaw_0'
const dimensions = ['standardDmg', 'dazeBuildup', 'anomBuildup']

// 3.4 HakushinData c89ce79, character/1021.json:627–645, 763–818, 1723–1782.
// Both inputs use 1021019. Disappearing Tail only repositions Nekomata.
describe('Nekomata Dodge Counters', () => {
  it.each([0, 1, 6])(
    'lists each unlocked counter once per dimension and no movement at Potential Lv. %i',
    (potential) => {
      const { calc } = squad([{ key, potential }])
      const listed = calc
        .withTag({ src: key, dst: key })
        .listFormulas(own.listing.formulas)
        .filter(({ tag }) => tag.name?.startsWith('Dodge'))
      for (const { tag } of listed) {
        expect(tag.attribute).toBe('physical')
        expect(tag.damageType1).toBe('dodgeCounter')
      }
      const unlocked = potential ? [phantom, fluffy] : [phantom]
      const expected = unlocked.flatMap((hit) =>
        dimensions.map((q) => `${hit}:${q}`)
      )
      expect(listed.map(({ tag }) => `${tag.name}:${tag.q}`).sort()).toEqual(
        expected.sort()
      )
    }
  )

  it('returns zero for Fluffy Piercing Claw at Potential Lv. 0', () => {
    const base = squad([{ key }])
    for (const q of dimensions)
      expect(base.formula(key, `${fluffy}:${q}`), q).toEqual(0)
  })

  it('applies flat DMG once only when Fluffy Piercing Claw is unlocked', () => {
    expectEnhancedFlatDmg(key, [fluffy])
  })

  it('preserves the saved Phantom Claws target and other results on unlock', () => {
    const base = squad([{ key }])
    const unlocked = squad([{ key, potential: 1 }])
    expect(base.formula(key, `${phantom}:standardDmg`)).toBeGreaterThan(0)
    expectExistingResultsUnchanged(key, base, unlocked, [
      fluffy,
      'super_mean_pawprint_dmg',
    ])
  })

  // 1021019 at effective Dodge Lv. 1 and 11. M3 and M5 each add two
  // levels (3.4 HakushinData c89ce79, character/1021.json:1656–1672).
  it.each([
    { potential: 1, dodge: 1, mindscape: 0, dmg: 12.639, daze: 1.646 },
    { potential: 6, dodge: 11, mindscape: 0, dmg: 24.129, daze: 2.396 },
    { potential: 1, dodge: 9, mindscape: 3, dmg: 24.129, daze: 2.396 },
    { potential: 6, dodge: 7, mindscape: 5, dmg: 24.129, daze: 2.396 },
  ])(
    'uses Dodge Lv. $dodge plus M$mindscape for Fluffy Piercing Claw independently of Basic Attack',
    ({ potential, dodge, mindscape, dmg, daze }) => {
      for (const basic of [1, 11]) {
        const neko = squad(
          [{ key, potential, mindscape, skills: { dodge, basic } }],
          [enemyDebuff.common.defRed_.add(1)],
          'nonCrit'
        )
        expect(neko.formula(key, `${fluffy}:standardDmg`)).toBeCloseTo(
          dmg * neko.final(key, 'atk')
        )
        expect(neko.formula(key, `${fluffy}:dazeBuildup`)).toBeCloseTo(
          daze * neko.final(key, 'impact')
        )
        expect(neko.formula(key, `${fluffy}:anomBuildup`)).toBeCloseTo(
          (1.5666 * neko.final(key, 'anomMas')) / 100,
          6
        )
      }
    }
  )

  it('applies Physical and Dodge Counter bonuses once each to Fluffy Piercing Claw', () => {
    const damage = (...stats: TagMapNodeEntries) =>
      squad([{ key, potential: 1, stats }]).formula(
        key,
        `${fluffy}:standardDmg`
      )
    const physical = ownBuff.combat.dmg_.physical.add(0.2)
    const counter = ownBuff.combat.dmg_.addWithDmgType('dodgeCounter', 0.3)
    const base = damage()
    expect(damage(physical)).toBeCloseTo(base * 1.2)
    expect(damage(...counter)).toBeCloseTo(base * 1.3)
    expect(damage(physical, ...counter)).toBeCloseTo(base * 1.5)
  })
})

// Mindscape 1 ignores 16% Physical RES on back attacks. "While Pawpad Ambush is
// active, all of Nekomata's attacks count as hitting from behind", and only the
// enhanced kit (Potential Lv. 1+) has that state (HakushinData c89ce79,
// character/1021.json). The game sets `Actor_Backstab`, which Mindscape 1 checks:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Tsubaki_UniqueSkill_Awaken.json#L637-L643
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/TsubakiAbility/Tsubaki_Talent_01.json#L10-L22
// "If the enemy is Stunned, all Nekomata's attacks against them are considered
// back attacks", at any Potential level. Mindscape 1 sets that itself:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/TsubakiAbility/Tsubaki_Talent_01.json#L24-L38
describe('Nekomata’s Mindscape 1', () => {
  type Case = {
    mindscape: number
    potential: number
    conds: Record<string, number>
    ignored: number
  }
  it.each<Case>([
    { mindscape: 1, potential: 1, conds: {}, ignored: 0 },
    { mindscape: 1, potential: 1, conds: { from_behind: 1 }, ignored: 0.16 },
    { mindscape: 1, potential: 1, conds: { pawpad_ambush: 1 }, ignored: 0.16 },
    {
      mindscape: 1,
      potential: 1,
      conds: { from_behind: 1, pawpad_ambush: 1 },
      ignored: 0.16,
    },
    { mindscape: 1, potential: 0, conds: { from_behind: 1 }, ignored: 0.16 },
    { mindscape: 1, potential: 0, conds: { pawpad_ambush: 1 }, ignored: 0 },
    { mindscape: 0, potential: 1, conds: { pawpad_ambush: 1 }, ignored: 0 },
  ])(
    'ignores $ignored Physical RES at M$mindscape and Potential Lv. $potential with $conds',
    ({ ignored, ...member }) => {
      // Potential Lv. 1 has no CRIT DMG for Pawpad Ambush, so only RES differs
      const damage = (conds: Record<string, number>) =>
        squad(
          [{ key, ...member, conds }],
          [enemy.common.res_.physical.add(0.2)]
        ).formula(key, `${phantom}:standardDmg`)
      expect(damage(member.conds) / damage({})).toBeCloseTo(
        (0.8 + ignored) / 0.8
      )
    }
  )
  it.each<Case>([
    { mindscape: 1, potential: 0, conds: {}, ignored: 0.16 },
    { mindscape: 1, potential: 1, conds: {}, ignored: 0.16 },
    { mindscape: 1, potential: 6, conds: {}, ignored: 0.16 },
    { mindscape: 1, potential: 0, conds: { from_behind: 1 }, ignored: 0.16 },
    { mindscape: 1, potential: 1, conds: { pawpad_ambush: 1 }, ignored: 0.16 },
    {
      mindscape: 1,
      potential: 1,
      conds: { from_behind: 1, pawpad_ambush: 1 },
      ignored: 0.16,
    },
    { mindscape: 0, potential: 0, conds: {}, ignored: 0 },
    {
      mindscape: 0,
      potential: 1,
      conds: { from_behind: 1, pawpad_ambush: 1 },
      ignored: 0,
    },
  ])(
    'ignores $ignored Physical RES on a Stunned enemy at M$mindscape and Potential Lv. $potential with $conds',
    ({ ignored, conds, ...member }) => {
      const damage = (stunned: number, conds: Record<string, number>) =>
        squad(
          [{ key, ...member, conds }],
          [
            enemy.common.res_.physical.add(0.2),
            conditionalEntries('enemy', key, null)('isStunned', stunned),
          ]
        ).formula(key, `${phantom}:standardDmg`)
      // The Stun DMG Multiplier is 150%
      expect(damage(1, conds) / damage(0, {})).toBeCloseTo(
        (1.5 * (0.8 + ignored)) / 0.8
      )
    }
  )
})
