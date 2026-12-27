import { characterId } from '../char/testSquad'
import {
  defGain,
  fireRes,
  phoenix,
  resGain,
  testSharedIgnores,
} from './testIgnoreTable'

/**
 * The six kits in #378 that register an Anomaly damage hook
 * (`OnBuffDamageHitOther` or `OnBuffDamageBeingHit`) next to the direct one.
 * They stay on the shared `resIgn_` and `defIgn_`, except that Aria's M2 has
 * `direct_defIgn_` for direct hits and `defIgn_` for Perfect Pitch Abloom only,
 * as her Anomaly damage hook covers nothing else. Vivian's M2 registers only
 * the Anomaly damage hook, for one Abloom source. Values: HakushinData 3.4,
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
        conds: { abloomContributor: characterId('Anby') },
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
      { key: 'Soldier11' },
      phoenix,
      {
        key: 'Remielle',
        conds: { voidflareContributor: characterId('Burnice') },
      },
    ],
    direct: [
      ['Burnice', 'm6_additional_afterburn_dmg', resGain(0.25, fireRes)],
      ['Soldier11', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Burnice', 'anomalyDmgInst', resGain(0.25, fireRes)], // Burn
      ['Burnice', 'disorderDmgInst_fire', 1],
      ['Soldier11', 'anomalyDmgInst', resGain(0.25, fireRes)],
      ['Soldier11', 'disorderDmgInst_fire', 1],
      // Not Burn, or not verified to be (see `m6_burn_fire_resIgn_`)
      ['Soldier11', 'ultAbloomDmg', 1],
      ['Remielle', 'ult_luminize_dmg', 1],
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
      ['Kafka', 'EXSpecialAttackNocturneHuntRecitative_1', defGain(0.3)],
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
      ['Phoenix', 'ultAbloomDmg', resGain(0.15, fireRes) * defGain(0.4)],
      ['Piper', 'anomalyDmgInst', 1],
    ],
  },
  {
    source: 'Vivian M2',
    listed: ['Vivian', 'm2_resIgn_', 0.15],
    squad: (on) => [
      { key: 'Vivian', mindscape: on ? 2 : 1, conds: { abloom: 1 } },
      { key: 'Piper' },
      phoenix,
    ],
    direct: [
      ['Vivian', 'standardDmgInst', 1],
      ['Piper', 'standardDmgInst', 1],
    ],
    // M2 also raises this Abloom to 130% of its original value
    anomaly: [
      ['Vivian', 'coreAbloomDmg', 1.3 * resGain(0.15)],
      ['Piper', 'coreAbloomDmg', 1.3 * resGain(0.15)],
      ['Vivian', 'anomalyDmgInst', 1],
      ['Piper', 'anomalyDmgInst', 1],
      ['Piper', 'ultAbloomDmg', 1],
    ],
  },
])
