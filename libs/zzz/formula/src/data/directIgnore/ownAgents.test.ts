import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { SquadMember } from '../char/testSquad'
import { ownBuff } from '../util'
import {
  anomalySquad,
  anomalySquadHits,
  characterId,
  defGain,
  fireRes,
  phoenix,
  resGain,
  testDirectIgnores,
  windswept,
} from './testIgnoreTable'

const extra = () => [windswept]

/** Velina makes a Vortex of the Agent's Anomaly, and deals Wind Abloom. */
const velinaWith = (conds: Record<string, number>): SquadMember => ({
  key: 'Velina',
  conds: { windAbloom: 2, ...conds },
})

/** `key` owns the Vortex and builds the Windswept that Velina's Abloom uses. */
const velinaWithWind = (key: CharacterKey) =>
  velinaWith({
    vortexOwner: characterId(key),
    windContributor: characterId(key),
  })

// Values: HakushinData 3.4, `libs/zzz/stats/Data/Characters`. Hooks: #378
testDirectIgnores([
  {
    source: 'Claret M2',
    listed: ['Claret', 'm2_electric_resIgn_', 0.18],
    squad: (on) =>
      anomalySquad({
        key: 'Claret',
        mindscape: 2,
        conds: { crimsonInscription: +on },
      }),
    extra,
    direct: [
      ['Claret', 'sharpDmgInst', resGain(0.18)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Claret', 'electric'),
  },
  {
    source: 'Ellen, Potential',
    listed: ['Ellen', 'ability_ice_resIgn_', 0.1],
    // Potential Lv. 1 ignores no RES. Lycaon turns on the Additional Ability,
    // whose stacks also raise Ice DMG, so they stay on
    squad: (on) => [
      { key: 'Ellen', potential: on ? 6 : 1, conds: { ice_attacks: 10 } },
      // Lycaon can build Ice too, so name the source of the Vortex
      velinaWith({ vortexContributor: characterId('Ellen') }),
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
    source: 'Ellen, Potential with Phoenix',
    listed: ['Ellen', 'ability_ice_resIgn_', 0.1],
    // Phoenix takes Velina's place, to trigger Ellen's own Abloom
    squad: (on) => [
      { key: 'Ellen', potential: on ? 6 : 1, conds: { ice_attacks: 10 } },
      phoenix,
      { key: 'Lycaon' },
    ],
    direct: [['Ellen', 'standardDmgInst', resGain(0.1)]],
    anomaly: [['Ellen', 'ultAbloomDmg']],
  },
  {
    source: 'Evelyn M1',
    listed: ['Evelyn', 'm1_defIgn_', 0.12],
    squad: (on) =>
      anomalySquad({
        key: 'Evelyn',
        mindscape: 1,
        conds: { enemy_bound: +on },
      }),
    extra,
    direct: [
      ['Evelyn', 'standardDmgInst', defGain(0.12)],
      ['Evelyn', 'BasicAttackRazorWire_0', defGain(0.12)], // Physical
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Evelyn', 'fire'),
  },
  {
    source: 'Harumasa M6',
    listed: ['Harumasa', 'm6_electric_resIgn_', 0.15],
    squad: (on) =>
      anomalySquad({
        key: 'Harumasa',
        mindscape: 6,
        conds: { haOtoNoYa: +on },
      }),
    extra,
    direct: [
      ['Harumasa', 'standardDmgInst', resGain(0.15)],
      ['Harumasa', 'BasicAttackCloudPiercer_0', 1], // Physical
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Harumasa', 'electric'),
  },
  {
    source: 'Harumasa, Potential',
    listed: ['Harumasa', 'potential_dash_electric_resIgn_', 0.15],
    // Focus also gives 12% combat ATK, so he has it from elsewhere when off
    squad: (on) =>
      anomalySquad({
        key: 'Harumasa',
        potential: 6,
        conds: { focus: +on },
        stats: on ? [] : [ownBuff.combat.atk_.add(0.12)],
      }),
    extra,
    direct: [
      ['Harumasa', 'DashAttackHitenNoTsuruSlash_0', resGain(0.15)],
      ['Harumasa', 'DashAttackHitenNoTsuruSlash_1', resGain(0.15)],
      ['Harumasa', 'DashAttackHitenNoTsuruSlash_2', resGain(0.15)],
      ['Harumasa', 'ChasingThunder_0', resGain(0.15)],
      ['Harumasa', 'standardDmgInst', 1],
      ['Harumasa', 'UltimateZanshin_0', 1],
      ['Harumasa', 'DashAttackHitenNoTsuru_0', 1], // Physical
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Harumasa', 'electric'),
  },
  {
    source: 'Hugo M4',
    listed: ['Hugo', 'm4_ice_resIgn_', 0.12],
    squad: (on) =>
      anomalySquad({
        key: 'Hugo',
        mindscape: 4,
        conds: { charged_shot_hit: +on },
      }),
    extra,
    direct: [
      ['Hugo', 'standardDmgInst', resGain(0.12)],
      ['Hugo', 'BasicAttackDarkAbyssQuartet_0', 1], // Physical
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Hugo', 'ice'),
  },
  {
    source: 'Manato M2',
    listed: ['Manato', 'm2_fire_resIgn_', 0.08],
    // Molten Edge also raises Fire DMG, so it stays on
    squad: (on) =>
      anomalySquad({
        key: 'Manato',
        mindscape: on ? 2 : 1,
        conds: { moltenEdge: 1 },
      }),
    extra,
    direct: [
      ['Manato', 'sheerDmgInst', resGain(0.08, fireRes)],
      ['Manato', 'BasicAttackBlazingWindSlash_0', 1], // Physical
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Manato', 'fire'),
  },
  {
    source: 'Nekomata M1',
    listed: ['Nekomata', 'm1_physical_resIgn_', 0.16],
    squad: (on) =>
      anomalySquad({
        key: 'Nekomata',
        mindscape: 1,
        conds: { from_behind: +on },
      }),
    extra,
    direct: [
      ['Nekomata', 'standardDmgInst', resGain(0.16)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Nekomata', 'physical'),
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
    // Silver Star also raises her DMG, so it stays on
    squad: (on) =>
      anomalySquad({
        key: 'Soldier0Anby',
        mindscape: on ? 4 : 3,
        conds: { markedWithSilverStar: 1 },
      }),
    extra,
    direct: [
      ['Soldier0Anby', 'standardDmgInst', resGain(0.12)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Soldier0Anby', 'electric'),
  },
  {
    source: 'Starlight - Billy M1',
    listed: ['StarlightBilly', 'm1_physical_resIgn_', 0.18],
    squad: (on) =>
      anomalySquad({
        key: 'StarlightBilly',
        mindscape: 1,
        conds: { exSpecialHit: +on },
      }),
    extra,
    // The EX Special Attack only starts it: it covers every direct hit
    direct: [
      ['StarlightBilly', 'sheerDmgInst', resGain(0.18)],
      ['StarlightBilly', 'BasicAttackKnightsTechnique_0', resGain(0.18)],
      ['StarlightBilly', 'DodgeCounterDuelKing_0', resGain(0.18)],
      ['StarlightBilly', 'EXSpecialAttackCoolWheelie_0', resGain(0.18)],
      ['StarlightBilly', 'UltimateStarlightKnightFlyingKick_0', resGain(0.18)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('StarlightBilly', 'physical'),
  },
  {
    source: 'Sunbringer Core',
    listed: ['Sunbringer', 'core_defIgn_', 0.2],
    squad: (on) =>
      anomalySquad({ key: 'Sunbringer', conds: { eternalDay: +on } }),
    extra,
    direct: [
      ['Sunbringer', 'sharpDmgInst', defGain(0.2)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Sunbringer', 'fire'),
  },
  {
    source: 'Sunbringer M1',
    listed: ['Sunbringer', 'm1_fire_resIgn_', 0.15],
    squad: (on) => anomalySquad({ key: 'Sunbringer', mindscape: +on }),
    extra,
    direct: [
      ['Sunbringer', 'sharpDmgInst', resGain(0.15, fireRes)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Sunbringer', 'fire'),
  },
  {
    source: 'Sunbringer M6',
    listed: ['Sunbringer', 'm6_defIgn_', 0.15],
    squad: (on) => anomalySquad({ key: 'Sunbringer', mindscape: on ? 6 : 5 }),
    extra,
    direct: [
      ['Sunbringer', 'sharpDmgInst', defGain(0.15)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Sunbringer', 'fire'),
  },
  {
    source: 'Ye Shunguang M1',
    listed: ['YeShunguang', 'm1_defIgn_', 0.2],
    // M1 also gives 10% DMG, so M0 gets the same
    squad: (on) =>
      anomalySquad({
        key: 'YeShunguang',
        mindscape: +on,
        stats: on ? [] : [ownBuff.combat.common_dmg_.add(0.1)],
      }),
    extra,
    direct: [
      ['YeShunguang', 'standardDmgInst', defGain(0.2)],
      ['Velina', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('YeShunguang', 'physical'),
  },
])
