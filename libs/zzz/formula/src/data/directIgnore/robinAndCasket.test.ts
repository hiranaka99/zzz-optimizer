import { allStats } from '@genshin-optimizer/zzz/stats'
import type { SquadMember } from '../char/testSquad'
import { conditionalEntries } from '../util'
import {
  defGain,
  resGain,
  testDirectIgnores,
  wengine,
  wengineStatsOnly,
} from './testIgnoreTable'

const windswept = conditionalEntries('anomaly', 'Velina', null)('windswept', 1)
const burnice = Number(allStats.char.Burnice.id)
const roxy = Number(allStats.char.Roxy.id)

/** Velina deals Windswept, Vortex and Wind Abloom. */
const velina = {
  key: 'Velina',
  conds: { windAbloom: 2, vortexContributor: burnice },
} as const

const windAnomalies = [
  ['Burnice', 'anomalyDmgInst'], // Burn
  ['Burnice', 'disorderDmgInst_fire'],
  ['Burnice', 'vortexDmgInst_fire'],
  ['Velina', 'anomalyDmgInst'], // Windswept
  ['Velina', 'vortexDmgInst_fire'],
  ['Velina', 'windAbloomDmg'],
] as const

const remielle: SquadMember = {
  key: 'Remielle',
  mindscape: 1, // Special Voidflares
  conds: { voidflareContributor: burnice },
}
const remielleHits = ['standardDmgInst', 'BasicAttackLeap_0'] as const
const luminize = [
  ['Remielle', 'ult_luminize_dmg'],
  ['Remielle', 'ult_specialLuminize_dmg'],
  ['Remielle', 'ult_fullStoreLuminize_dmg'],
  ['Burnice', 'anomalyDmgInst'],
] as const

/** `squadCalculator` gives the enemy 10% Fire RES */
const fireRes = 0.1

const casket = (on: boolean) =>
  on ? wengine('CrimsonMoonCasket') : wengineStatsOnly('CrimsonMoonCasket')

// HakushinData character/1661.json (3.4) and the direct-hit hooks in #378
testDirectIgnores([
  {
    source: 'Robin M1',
    listed: ['Burnice', 'm1_defIgn_', 0.2],
    squad: (on) => [
      { key: 'Robin', mindscape: 1, conds: { accentBeat: +on } },
      velina,
      { key: 'Burnice' },
    ],
    extra: () => [windswept],
    direct: [
      ['Robin', 'standardDmgInst', defGain(0.2)],
      ['Velina', 'standardDmgInst', defGain(0.2)],
      ['Burnice', 'standardDmgInst', defGain(0.2)],
    ],
    anomaly: [['Robin', 'anomalyDmgInst'], ...windAnomalies],
  },
  {
    source: 'Robin M1 with Remielle',
    listed: ['Remielle', 'm1_defIgn_', 0.2],
    squad: (on) => [
      { key: 'Robin', mindscape: 1, conds: { accentBeat: +on } },
      remielle,
      { key: 'Burnice' },
    ],
    direct: remielleHits.map((name) => ['Remielle', name, defGain(0.2)]),
    anomaly: luminize,
  },
  {
    source: 'Robin M2',
    listed: ['Burnice', 'm2_resIgn_', 0.15],
    squad: (on) => [
      { key: 'Robin', mindscape: 2, conds: { aftershock: +on } },
      velina,
      { key: 'Burnice' },
    ],
    extra: () => [windswept],
    direct: [
      ['Robin', 'standardDmgInst', resGain(0.15)],
      ['Velina', 'standardDmgInst', resGain(0.15)],
      ['Burnice', 'standardDmgInst', resGain(0.15, fireRes)],
    ],
    anomaly: [['Robin', 'anomalyDmgInst'], ...windAnomalies],
  },
  {
    source: 'Robin M2 with Remielle',
    listed: ['Remielle', 'm2_resIgn_', 0.15],
    squad: (on) => [
      { key: 'Robin', mindscape: 2, conds: { aftershock: +on } },
      remielle,
      { key: 'Burnice' },
    ],
    // Attribute Flux: Remielle's hits deal the next member's attribute
    direct: remielleHits.map((name) => [
      'Remielle',
      name,
      resGain(0.15, fireRes),
    ]),
    anomaly: luminize,
  },
  // HakushinData weapon/14162.json (3.4), phase 1
  {
    source: 'Crimson Moon Casket',
    listed: ['Roxy', 'passive_wind_resIgn_', 0.15],
    // Roxy owns the Vortex and builds the Windswept that Velina's Abloom uses
    squad: (on) => [
      { key: 'Roxy', stats: casket(on) },
      {
        ...velina,
        conds: { ...velina.conds, vortexOwner: roxy, windContributor: roxy },
      },
      { key: 'Burnice' },
    ],
    extra: () => [windswept],
    direct: [
      ['Roxy', 'standardDmgInst', resGain(0.15)],
      ['Velina', 'standardDmgInst', 1],
      ['Burnice', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Roxy', 'anomalyDmgInst'], // Windswept
      ['Roxy', 'disorderDmgInst_wind'],
      ['Roxy', 'vortexDmgInst_fire'],
      ['Velina', 'anomalyDmgInst'],
      ['Velina', 'windAbloomDmg'],
      ['Burnice', 'vortexDmgInst_fire'],
    ],
  },
  {
    source: 'Crimson Moon Casket on an Ice wearer',
    listed: ['Lycaon', 'passive_wind_resIgn_', 0.15],
    squad: (on) => [
      { key: 'Lycaon', stats: casket(on) },
      { key: 'Roxy', stats: casket(on) },
    ],
    extra: () => [windswept],
    direct: [
      ['Lycaon', 'standardDmgInst', 1],
      ['Roxy', 'standardDmgInst', resGain(0.15)],
    ],
    anomaly: [
      ['Lycaon', 'anomalyDmgInst'],
      ['Lycaon', 'vortexDmgInst_ice'],
      ['Roxy', 'vortexDmgInst_ice'],
    ],
  },
])
