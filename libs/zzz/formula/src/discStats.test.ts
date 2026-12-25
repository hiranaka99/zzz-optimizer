import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscMainStatKeys,
  allDiscSlotKeys,
  allDiscSubStatKeys,
  type DiscMainStatKey,
  type DiscMainSubStatKey,
  type DiscRarityKey,
  type DiscSlotKey,
  type DiscSubStatKey,
  discMaxLevel,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
import { getStatFromStatKey, own } from './data/util'
import {
  discsToTagMapNodeEntries,
  loadFormulaSheets,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from './index'

beforeAll(() => loadFormulaSheets(['Anby'], []))

/** The stats that a disc gives to the Agent who wears it. */
function statsFrom(disc: Partial<IDisc>) {
  const calc = (discs: IDisc[]) =>
    zzzCalculatorWithEntries([
      ...teamData(['Anby']),
      ...withMember('Anby', ...discsToTagMapNodeEntries(discs)),
    ]).withTag({ src: 'Anby', dst: 'Anby', preset: 'preset0' })
  const worn = calc([
    {
      setKey: 'SwingJazz',
      slotKey: '1',
      rarity: 'S',
      mainStatKey: 'hp',
      level: 0,
      substats: [],
      location: '',
      lock: false,
      trash: false,
      ...disc,
    },
  ])
  const without = calc([])
  return (key: DiscMainSubStatKey) => {
    const stat = getStatFromStatKey(own.initial, key)
    return worn.compute(stat).val - without.compute(stat).val
  }
}

type Values<K extends string> = Record<K, [B: number, A: number, S: number]>
const ranks: DiscRarityKey[] = ['B', 'A', 'S']

// One roll in ZZZ 3.4: libraries 2000 (B-Rank), 3000 (A) and 4000 (S), by
// property ID. Percentages are stored in hundredths of a percent.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L453-L633
const rolls: Values<DiscSubStatKey> = {
  hp: [37, 75, 112], // 11103
  atk: [6, 13, 19], // 12103
  def: [5, 10, 15], // 13103
  hp_: [0.01, 0.02, 0.03], // 11102
  atk_: [0.01, 0.02, 0.03], // 12102
  def_: [0.016, 0.032, 0.048], // 13102
  pen: [3, 6, 9], // 23203
  crit_: [0.008, 0.016, 0.024], // 20103
  crit_dmg_: [0.016, 0.032, 0.048], // 21103
  anomProf: [3, 6, 9], // 31203
}

it.each(allDiscSubStatKeys)(
  'one roll of %s has its game value at each rank',
  (key) => {
    const slotKey: DiscSlotKey = key === 'hp' ? '2' : '1'
    for (const [i, rarity] of ranks.entries()) {
      const stat = statsFrom({
        slotKey,
        mainStatKey: discSlotToMainStatKeys[slotKey][0],
        rarity,
        substats: [{ key, upgrades: 1 }],
      })
      expect(stat(key), rarity).toBeCloseTo(rolls[key][i], 9)
    }
  }
)

// Main stats at the maximum level in ZZZ 3.4: four times their value at Lv. 0,
// which is in libraries 201-206 (B-Rank), 301-306 (A) and 401-406 (S), one for
// each slot.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L3-L452
// The maximum level adds 30000 hundredths of a percent, for every rank:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/EquipmentLevelTemplateTb.json#L75-L314
const elementalDmg: Values<string>[string] = [0.1, 0.2, 0.3]
const maxMainStats: Values<DiscMainStatKey> = {
  hp: [732, 1468, 2200], // 11103: 183, 367, 550
  atk: [104, 212, 316], // 12103: 26, 53, 79
  def: [60, 124, 184], // 13103: 15, 31, 46
  hp_: [0.1, 0.2, 0.3], // 11102
  atk_: [0.1, 0.2, 0.3], // 12102
  def_: [0.16, 0.32, 0.48], // 13102
  crit_: [0.08, 0.16, 0.24], // 20103
  crit_dmg_: [0.16, 0.32, 0.48], // 21103
  anomProf: [32, 60, 92], // 31203: 8, 15, 23
  electric_dmg_: elementalDmg, // 31803
  fire_dmg_: elementalDmg, // 31603
  ice_dmg_: elementalDmg, // 31703
  physical_dmg_: elementalDmg, // 31503
  ether_dmg_: elementalDmg, // 31903
  wind_dmg_: elementalDmg, // 32303
  pen_: [0.08, 0.16, 0.24], // 23103
  anomMas_: [0.1, 0.2, 0.3], // 31402
  impact_: [0.06, 0.12, 0.18], // 12202
  enerRegen_: [0.2, 0.4, 0.6], // 30502
}
const slotOf = objKeyMap(
  allDiscMainStatKeys,
  (key) =>
    allDiscSlotKeys.find((slot) => discSlotToMainStatKeys[slot].includes(key))!
)

it.each(allDiscMainStatKeys)(
  'the main stat %s has its game value at each rank',
  (key) => {
    for (const [i, rarity] of ranks.entries()) {
      const disc = { slotKey: slotOf[key], mainStatKey: key, rarity }
      const max = maxMainStats[key][i]
      const finished = statsFrom({ ...disc, level: discMaxLevel[rarity] })
      expect(finished(key), rarity).toBeCloseTo(max, 9)
      expect(statsFrom({ ...disc, level: 0 })(key), rarity).toBeCloseTo(
        max / 4,
        9
      )
    }
  }
)
