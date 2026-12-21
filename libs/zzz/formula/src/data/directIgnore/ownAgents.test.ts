import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats } from '@genshin-optimizer/zzz/stats'
import type { SquadMember } from '../char/testSquad'
import { conditionalEntries, ownBuff } from '../util'
import { defGain, resGain, testDirectIgnores } from './testIgnoreTable'

const windswept = conditionalEntries('anomaly', 'Velina', null)('windswept', 1)
const extra = () => [windswept]

const id = (key: CharacterKey) => Number(allStats.char[key].id)

/** Velina makes a Vortex of the Agent's Anomaly, and deals Wind Abloom. */
const velinaWith = (conds: Record<string, number>): SquadMember => ({
  key: 'Velina',
  conds: { windAbloom: 2, ...conds },
})
const velina = velinaWith({})

/** `key` owns the Vortex and builds the Windswept that Velina's Abloom uses. */
const velinaWithWind = (key: CharacterKey) =>
  velinaWith({ vortexOwner: id(key), windContributor: id(key) })

/** `squadCalculator` gives the enemy 10% Fire RES */
const fireRes = 0.1

// Values: HakushinData 3.4, `libs/zzz/stats/Data/Characters`. Hooks: #378
testDirectIgnores([
  {
    source: 'Claret M2',
    listed: ['Claret', 'm2_electric_resIgn_', 0.18],
    squad: (on) => [
      { key: 'Claret', mindscape: 2, conds: { crimsonInscription: +on } },
      velina,
    ],
    extra,
    direct: [
      ['Claret', 'sharpDmgInst', resGain(0.18)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Claret', 'anomalyDmgInst'], // Shock
      ['Claret', 'disorderDmgInst_electric'],
      ['Claret', 'vortexDmgInst_electric'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Ellen, Potential',
    listed: ['Ellen', 'ability_ice_resIgn_', 0.1],
    // Potential Lv. 1 ignores no RES. Lycaon turns on the Additional Ability,
    // whose stacks also raise Ice DMG, so they stay on
    squad: (on) => [
      { key: 'Ellen', potential: on ? 6 : 1, conds: { ice_attacks: 10 } },
      // Lycaon can build Ice too, so name the source of the Vortex
      velinaWith({ vortexContributor: id('Ellen') }),
      { key: 'Lycaon' },
    ],
    extra,
    direct: [
      ['Ellen', 'standardDmgInst', resGain(0.1)],
      ['Ellen', 'BasicAttackSawTeethTrimming_0', 1], // Physical
      ['Lycaon', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Ellen', 'anomalyDmgInst'], // Shatter
      ['Ellen', 'disorderDmgInst_ice'],
      ['Ellen', 'vortexDmgInst_ice'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Evelyn M1',
    listed: ['Evelyn', 'm1_defIgn_', 0.12],
    squad: (on) => [
      { key: 'Evelyn', mindscape: 1, conds: { enemy_bound: +on } },
      velina,
    ],
    extra,
    direct: [
      ['Evelyn', 'standardDmgInst', defGain(0.12)],
      ['Evelyn', 'BasicAttackRazorWire_0', defGain(0.12)], // Physical
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Evelyn', 'anomalyDmgInst'], // Burn
      ['Evelyn', 'disorderDmgInst_fire'],
      ['Evelyn', 'vortexDmgInst_fire'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Harumasa M6',
    listed: ['Harumasa', 'm6_electric_resIgn_', 0.15],
    squad: (on) => [
      { key: 'Harumasa', mindscape: 6, conds: { haOtoNoYa: +on } },
      velina,
    ],
    extra,
    direct: [
      ['Harumasa', 'standardDmgInst', resGain(0.15)],
      ['Harumasa', 'BasicAttackCloudPiercer_0', 1], // Physical
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Harumasa', 'anomalyDmgInst'], // Shock
      ['Harumasa', 'disorderDmgInst_electric'],
      ['Harumasa', 'vortexDmgInst_electric'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Hugo M4',
    listed: ['Hugo', 'm4_ice_resIgn_', 0.12],
    squad: (on) => [
      { key: 'Hugo', mindscape: 4, conds: { charged_shot_hit: +on } },
      velina,
    ],
    extra,
    direct: [
      ['Hugo', 'standardDmgInst', resGain(0.12)],
      ['Hugo', 'BasicAttackDarkAbyssQuartet_0', 1], // Physical
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Hugo', 'anomalyDmgInst'], // Shatter
      ['Hugo', 'disorderDmgInst_ice'],
      ['Hugo', 'vortexDmgInst_ice'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Manato M2',
    listed: ['Manato', 'm2_fire_resIgn_', 0.08],
    // Molten Edge also raises Fire DMG, so it stays on
    squad: (on) => [
      { key: 'Manato', mindscape: on ? 2 : 1, conds: { moltenEdge: 1 } },
      velina,
    ],
    extra,
    direct: [
      ['Manato', 'sheerDmgInst', resGain(0.08, fireRes)],
      ['Manato', 'BasicAttackBlazingWindSlash_0', 1], // Physical
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Manato', 'anomalyDmgInst'], // Burn
      ['Manato', 'disorderDmgInst_fire'],
      ['Manato', 'vortexDmgInst_fire'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Nekomata M1',
    listed: ['Nekomata', 'm1_physical_resIgn_', 0.16],
    squad: (on) => [
      { key: 'Nekomata', mindscape: 1, conds: { from_behind: +on } },
      velina,
    ],
    extra,
    direct: [
      ['Nekomata', 'standardDmgInst', resGain(0.16)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Nekomata', 'anomalyDmgInst'], // Assault
      ['Nekomata', 'disorderDmgInst_physical'],
      ['Nekomata', 'vortexDmgInst_physical'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Roxy M6',
    listed: ['Roxy', 'm6_wind_resIgn_', 0.15],
    squad: (on) => [
      { key: 'Roxy', mindscape: on ? 6 : 5 },
      velinaWithWind('Roxy'),
      { key: 'Burnice' },
    ],
    extra,
    direct: [
      ['Roxy', 'standardDmgInst', resGain(0.15)],
      ['Velina', 'standardDmgInst', 1],
      ['Burnice', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Roxy', 'anomalyDmgInst'], // Windswept
      ['Roxy', 'disorderDmgInst_wind'],
      ['Roxy', 'vortexDmgInst_fire'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Severian M1',
    listed: ['Severian', 'm1_wind_resIgn_', 0.15],
    squad: (on) => [
      { key: 'Severian', mindscape: +on },
      velinaWithWind('Severian'),
      { key: 'Burnice' },
    ],
    extra,
    direct: [
      ['Severian', 'standardDmgInst', resGain(0.15)],
      ['Velina', 'standardDmgInst', 1],
      ['Burnice', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Severian', 'anomalyDmgInst'], // Windswept
      ['Severian', 'disorderDmgInst_wind'],
      ['Severian', 'vortexDmgInst_fire'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Soldier 0 - Anby M4',
    listed: ['Soldier0Anby', 'm4_electric_resIgn_', 0.12],
    squad: (on) => [{ key: 'Soldier0Anby', mindscape: on ? 4 : 3 }, velina],
    extra,
    direct: [
      ['Soldier0Anby', 'standardDmgInst', resGain(0.12)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Soldier0Anby', 'anomalyDmgInst'], // Shock
      ['Soldier0Anby', 'disorderDmgInst_electric'],
      ['Soldier0Anby', 'vortexDmgInst_electric'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Sunbringer Core',
    listed: ['Sunbringer', 'core_defIgn_', 0.2],
    squad: (on) => [{ key: 'Sunbringer', conds: { eternalDay: +on } }, velina],
    extra,
    direct: [
      ['Sunbringer', 'sharpDmgInst', defGain(0.2)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Sunbringer', 'anomalyDmgInst'], // Burn
      ['Sunbringer', 'disorderDmgInst_fire'],
      ['Sunbringer', 'vortexDmgInst_fire'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Sunbringer M1',
    listed: ['Sunbringer', 'm1_fire_resIgn_', 0.15],
    squad: (on) => [{ key: 'Sunbringer', mindscape: +on }, velina],
    extra,
    direct: [
      ['Sunbringer', 'sharpDmgInst', resGain(0.15, fireRes)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Sunbringer', 'anomalyDmgInst'], // Burn
      ['Sunbringer', 'disorderDmgInst_fire'],
      ['Sunbringer', 'vortexDmgInst_fire'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Sunbringer M6',
    listed: ['Sunbringer', 'm6_defIgn_', 0.15],
    squad: (on) => [{ key: 'Sunbringer', mindscape: on ? 6 : 5 }, velina],
    extra,
    direct: [
      ['Sunbringer', 'sharpDmgInst', defGain(0.15)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Sunbringer', 'anomalyDmgInst'], // Burn
      ['Sunbringer', 'disorderDmgInst_fire'],
      ['Sunbringer', 'vortexDmgInst_fire'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
  {
    source: 'Ye Shunguang M1',
    listed: ['YeShunguang', 'm1_defIgn_', 0.2],
    // M1 also gives 10% DMG, so M0 gets the same
    squad: (on) => [
      {
        key: 'YeShunguang',
        mindscape: +on,
        stats: on ? [] : [ownBuff.combat.common_dmg_.add(0.1)],
      },
      velina,
    ],
    extra,
    direct: [
      ['YeShunguang', 'standardDmgInst', defGain(0.2)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['YeShunguang', 'anomalyDmgInst'], // Assault
      ['YeShunguang', 'disorderDmgInst_physical'],
      ['YeShunguang', 'vortexDmgInst_physical'],
      ['Velina', 'windAbloomDmg'],
    ],
  },
])
