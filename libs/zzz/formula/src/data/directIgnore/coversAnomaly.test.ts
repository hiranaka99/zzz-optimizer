import { allStats } from '@genshin-optimizer/zzz/stats'
import { defGain, resGain, testSharedIgnores } from './testIgnoreTable'

/** `squadCalculator` gives the enemy 10% Fire RES */
const fireRes = 0.1

/**
 * The six kits in #378 that register an Anomaly damage hook
 * (`OnBuffDamageHitOther` or `OnBuffDamageBeingHit`) next to the direct one.
 * They stay on the shared `resIgn_` and `defIgn_`. Values: HakushinData 3.4,
 * `libs/zzz/stats/Data/Characters`.
 */
testSharedIgnores([
  {
    source: 'Alice M4',
    listed: ['Alice', 'm4_physical_resIgn_', 0.1],
    squad: (on) => [{ key: 'Alice', mindscape: on ? 4 : 3 }, { key: 'Piper' }],
    direct: [['Alice', 'standardDmgInst', resGain(0.1)]],
    anomaly: [
      ['Alice', 'anomalyDmgInst', resGain(0.1)], // Assault
      ['Alice', 'disorderDmgInst_physical', resGain(0.1)],
      ['Piper', 'anomalyDmgInst', 1],
    ],
  },
  {
    source: 'Aria M2',
    listed: ['Aria', 'm2_defIgn_', 0.16],
    squad: (on) => [
      {
        key: 'Aria',
        mindscape: on ? 2 : 1,
        conds: { abloomContributor: Number(allStats.char.Anby.id) },
      },
      { key: 'Anby' },
    ],
    direct: [['Aria', 'standardDmgInst', defGain(0.16)]],
    anomaly: [
      ['Aria', 'perfectPitchAbloomDmg', defGain(0.16)],
      ['Aria', 'anomalyDmgInst', 1],
    ],
  },
  {
    source: 'Burnice M6',
    listed: ['Burnice', 'm6_burn_fire_resIgn_', 0.25],
    squad: (on) => [
      { key: 'Burnice', mindscape: 6, conds: { exSpecial_active: +on } },
    ],
    direct: [
      ['Burnice', 'm6_additional_afterburn_dmg', resGain(0.25, fireRes)],
    ],
    anomaly: [
      ['Burnice', 'anomalyDmgInst', resGain(0.25, fireRes)], // Burn
      ['Burnice', 'disorderDmgInst_fire', 1],
    ],
  },
  {
    source: 'Jane M2',
    listed: ['Jane', 'm2_defIgn_', 0.15],
    squad: (on) => [
      { key: 'Jane', mindscape: 2, conds: { gnawed: +on } },
      { key: 'Piper' },
    ],
    // Gnawed also lengthens Assault, which raises Physical Disorder
    direct: [
      ['Jane', 'standardDmgInst', defGain(0.15)],
      ['Piper', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Jane', 'anomalyDmgInst', defGain(0.15)], // Assault
      ['Piper', 'anomalyDmgInst', defGain(0.15)],
    ],
  },
  {
    source: 'Kafka M6',
    listed: ['Kafka', 'm6_recitative_defIgn_', 0.3],
    squad: (on) => [{ key: 'Kafka', mindscape: on ? 6 : 5 }],
    direct: [
      ['Kafka', 'EXSpecialAttackNocturneHuntRecitative_0', defGain(0.3)],
      ['Kafka', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Kafka', 'exSpecial_lightningSurge_dmg', defGain(0.3)],
      ['Kafka', 'anomalyDmgInst', 1],
    ],
  },
  {
    source: 'Phoenix M6',
    listed: ['Phoenix', 'm6_resIgn_', 0.15],
    squad: (on) => [
      { key: 'Phoenix', mindscape: on ? 6 : 5, conds: { ultAbloom: 1 } },
      { key: 'Piper' },
    ],
    direct: [['Phoenix', 'standardDmgInst', resGain(0.15, fireRes)]],
    anomaly: [
      ['Phoenix', 'anomalyDmgInst', resGain(0.15, fireRes)], // Burn
      ['Phoenix', 'disorderDmgInst_fire', resGain(0.15, fireRes)],
      ['Phoenix', 'abloomDmgInst', resGain(0.15, fireRes) * defGain(0.4)],
      ['Piper', 'anomalyDmgInst', 1],
    ],
  },
])
