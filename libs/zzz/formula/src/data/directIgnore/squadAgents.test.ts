import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats } from '@genshin-optimizer/zzz/stats'
import type { SquadMember } from '../char/testSquad'
import { conditionalEntries } from '../util'
import {
  defGain,
  type ListedHit,
  resGain,
  testDirectIgnores,
} from './testIgnoreTable'

const windswept = conditionalEntries('anomaly', 'Velina', null)('windswept', 1)

/** `squadCalculator` gives the enemy 10% Fire RES */
const fireRes = 0.1

/** Velina makes the squad deal Windswept, Vortex and Wind Abloom. */
const velinaWith = (fireTeammate: CharacterKey): SquadMember => ({
  key: 'Velina',
  conds: {
    windAbloom: 2,
    vortexContributor: Number(allStats.char[fireTeammate].id),
  },
})

/** Every kind of Anomaly damage Velina and a Fire teammate deal */
const anomaliesWith = (fireTeammate: CharacterKey): ListedHit[] => [
  [fireTeammate, 'anomalyDmgInst'], // Burn
  [fireTeammate, 'disorderDmgInst_fire'],
  [fireTeammate, 'vortexDmgInst_fire'],
  ['Velina', 'anomalyDmgInst'], // Windswept
  ['Velina', 'disorderDmgInst_wind'],
  ['Velina', 'vortexDmgInst_fire'],
  ['Velina', 'windAbloomDmg'],
]

/** Besiege on Seed and the Vanguard, who is Soldier 11 here (Attack) */
const seedM2 = {
  squad: (on: boolean): SquadMember[] => [
    {
      key: 'Seed',
      mindscape: 2,
      conds: { onslaught: 1, directStrikeDisplay: +on },
    },
    velinaWith('Soldier11'),
    { key: 'Soldier11' },
  ],
  extra: () => [windswept],
  anomaly: [
    ['Seed', 'anomalyDmgInst'], // Shock
    ['Seed', 'disorderDmgInst_electric'],
    ...anomaliesWith('Soldier11'),
  ] satisfies ListedHit[],
}

// Values: HakushinData character/<id>.json (3.4). Direct-hit hooks: #378
testDirectIgnores([
  {
    source: 'Dialyn M1', // 1481
    listed: ['Manato', 'm1_resIgn_', 0.15],
    // Manato is Rupture, which Dialyn's Additional Ability needs
    squad: (on) => [
      {
        key: 'Dialyn',
        mindscape: +on,
        conds: { overwhelmingly_positive: 1 },
      },
      velinaWith('Manato'),
      { key: 'Manato' },
    ],
    extra: () => [windswept],
    direct: [
      ['Dialyn', 'standardDmgInst', resGain(0.15)],
      ['Velina', 'standardDmgInst', resGain(0.15)],
      ['Manato', 'sheerDmgInst', resGain(0.15, fireRes)],
    ],
    anomaly: [['Dialyn', 'anomalyDmgInst'], ...anomaliesWith('Manato')],
  },
  {
    source: 'Lucia M1', // 1451
    listed: ['Manato', 'm1_resIgn_', 0.18],
    squad: (on) => [
      { key: 'Lucia', mindscape: +on, conds: { dreamersNurseryRhyme: 1 } },
      velinaWith('Manato'),
      { key: 'Manato' },
    ],
    extra: () => [windswept],
    direct: [
      ['Lucia', 'standardDmgInst', resGain(0.18)],
      ['Velina', 'standardDmgInst', resGain(0.18)],
      ['Manato', 'sheerDmgInst', resGain(0.18, fireRes)],
    ],
    anomaly: [['Lucia', 'anomalyDmgInst'], ...anomaliesWith('Manato')],
  },
  {
    source: 'Zhao M1', // 1341
    listed: ['Burnice', 'm1_resIgn_', 0.15],
    squad: (on) => [
      { key: 'Zhao', mindscape: 1, conds: { offField: +on } },
      velinaWith('Burnice'),
      { key: 'Burnice' },
    ],
    extra: () => [windswept],
    direct: [
      ['Zhao', 'standardDmgInst', resGain(0.15)],
      ['Velina', 'standardDmgInst', resGain(0.15)],
      ['Burnice', 'standardDmgInst', resGain(0.15, fireRes)],
    ],
    anomaly: [['Zhao', 'anomalyDmgInst'], ...anomaliesWith('Burnice')],
  },
  {
    source: 'Seed M2 on Seed', // 1461
    listed: ['Seed', 'm2_defIgn_', 0.2],
    ...seedM2,
    direct: [
      ['Seed', 'standardDmgInst', defGain(0.2)],
      ['Seed', 'BasicAttackFallingPetalsSlaughter_0', defGain(0.2)],
    ],
  },
  {
    source: 'Seed M2 on the Vanguard',
    listed: ['Soldier11', 'm2_vanguard_defIgn_', 0.2],
    ...seedM2,
    direct: [['Soldier11', 'standardDmgInst', defGain(0.2)]],
  },
])
