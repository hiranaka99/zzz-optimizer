import type { CharacterKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import { characterId } from '../char/testSquad'
import { gearEntries } from '../testGear'
import { conditionalEntries, ownBuff } from '../util'
import {
  anomalySquad,
  anomalySquadHits,
  defGain,
  fireRes,
  resGain,
  testDirectIgnores,
  wengineStatsOnly,
  windswept,
} from './testIgnoreTable'

/** Sets a W-Engine's conditional for its wearer */
const cond = (
  key: WengineKey,
  wearer: CharacterKey,
  name: string,
  value: number
) => conditionalEntries(key, wearer, null)(name, value)

// Values: HakushinData weapon/<id>.json (3.4), phase 1. Hooks: #378
testDirectIgnores([
  // 14130
  {
    source: 'Bellicose Blaze',
    listed: ['Billy', 'cond_fire_aftershock_defIgn_', 2 * 0.15],
    squad: () =>
      anomalySquad({ key: 'Billy', stats: gearEntries('BellicoseBlaze') }),
    extra: (on) => [
      windswept,
      cond('BellicoseBlaze', 'Billy', 'fire_aftershocks', on ? 2 : 0),
    ],
    // Neither Fire nor an Aftershock
    direct: [
      ['Billy', 'standardDmgInst', defGain(0.3)],
      ['Billy', 'BasicAttackFullFirepower_0', defGain(0.3)],
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Billy', 'physical'),
  },
  // 14163
  {
    source: 'Incarcerating Grip',
    listed: ['Severian', 'cond_wind_resIgn_', 0.15],
    // Severian owns the Vortex and builds the Windswept that Velina's Abloom
    // uses. Evelyn wears the W-Engine too, but deals no Wind DMG.
    squad: (on) => {
      // The conditional also gives ATK, so give the same ATK without it
      const stats = [
        ...gearEntries('IncarceratingGrip'),
        ownBuff.combat.atk_.add(on ? 0 : 0.1),
      ]
      return [
        { key: 'Severian', stats },
        {
          key: 'Velina',
          conds: {
            windAbloom: 2,
            vortexOwner: characterId('Severian'),
            windContributor: characterId('Severian'),
            vortexContributor: characterId('Evelyn'),
          },
        },
        { key: 'Evelyn', stats },
      ]
    },
    extra: (on) => [
      windswept,
      cond('IncarceratingGrip', 'Severian', 'basicHits', +on),
      cond('IncarceratingGrip', 'Evelyn', 'basicHits', +on),
    ],
    direct: [
      ['Severian', 'standardDmgInst', resGain(0.15)],
      ['Velina', 'standardDmgInst', 1],
      ['Evelyn', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Severian', 'anomalyDmgInst'], // Windswept
      ['Severian', 'disorderDmgInst_wind'],
      ['Severian', 'vortexDmgInst_fire'],
      ['Velina', 'windAbloomDmg'],
      ['Evelyn', 'anomalyDmgInst'],
      ['Evelyn', 'disorderDmgInst_fire'],
      ['Evelyn', 'vortexDmgInst_fire'],
    ],
  },
  // 14157
  {
    source: 'Chief Sidekick',
    listed: ['Koleda', 'passive_fire_resIgn_', 0.15],
    squad: (on) =>
      anomalySquad({
        key: 'Koleda',
        stats: (on ? gearEntries : wengineStatsOnly)('ChiefSidekick'),
      }),
    extra: () => [windswept],
    direct: [
      ['Koleda', 'standardDmgInst', resGain(0.15, fireRes)],
      ['Koleda', 'BasicAttackSmashNBash_0', 1], // Physical
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Koleda', 'fire'),
  },
  // 14143
  {
    source: 'Cloudcleave Radiance',
    listed: ['Billy', 'passive_physical_resIgn_', 0.2],
    squad: (on) =>
      anomalySquad({
        key: 'Billy',
        stats: (on ? gearEntries : wengineStatsOnly)('CloudcleaveRadiance'),
      }),
    extra: () => [windswept],
    direct: [
      ['Billy', 'standardDmgInst', resGain(0.2)],
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Billy', 'physical'),
  },
  {
    source: 'Cloudcleave Radiance on an Ice wearer',
    listed: ['Ellen', 'passive_physical_resIgn_', 0.2],
    squad: (on) =>
      anomalySquad({
        key: 'Ellen',
        stats: (on ? gearEntries : wengineStatsOnly)('CloudcleaveRadiance'),
      }),
    extra: () => [windswept],
    direct: [
      ['Ellen', 'standardDmgInst', 1],
      ['Ellen', 'BasicAttackSawTeethTrimming_0', resGain(0.2)], // Physical
    ],
    anomaly: anomalySquadHits('Ellen', 'ice'),
  },
  // 14155
  {
    source: 'Sol Exuvia',
    listed: ['Pyrois', 'cond_ether_resIgn_', 0.16],
    squad: () =>
      anomalySquad({ key: 'Pyrois', stats: gearEntries('SolExuvia') }),
    extra: (on) => [windswept, cond('SolExuvia', 'Pyrois', 'eclipse', +on)],
    direct: [
      ['Pyrois', 'standardDmgInst', resGain(0.16)],
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Pyrois', 'ether'),
  },
  // 14159
  {
    source: 'Knight’s Extolment',
    listed: ['Ellen', 'cond_ice_resIgn_', 0.2],
    squad: () =>
      anomalySquad({ key: 'Ellen', stats: gearEntries('KnightsExtolment') }),
    // The ignore needs both stacks
    extra: (on) => [
      windswept,
      cond('KnightsExtolment', 'Ellen', 'battleEdge', on ? 2 : 1),
    ],
    direct: [
      ['Ellen', 'standardDmgInst', resGain(0.2)],
      ['Ellen', 'BasicAttackSawTeethTrimming_0', 1], // Physical
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Ellen', 'ice'),
  },
  // 14129
  {
    source: 'Myriad Eclipse',
    listed: ['Hugo', 'deathSentence_defIgn_', 0.25],
    squad: () =>
      anomalySquad({ key: 'Hugo', stats: gearEntries('MyriadEclipse') }),
    extra: (on) => [
      windswept,
      cond('MyriadEclipse', 'Hugo', 'deathSentence', +on),
    ],
    direct: [
      ['Hugo', 'standardDmgInst', defGain(0.25)],
      ['Hugo', 'BasicAttackDarkAbyssQuartet_0', defGain(0.25)], // Physical
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Hugo', 'ice'),
  },
  // 14152
  {
    source: 'Serpentine Seeker',
    listed: ['Harumasa', 'cond_electric_defIgn_', 0.28],
    squad: () =>
      anomalySquad({ key: 'Harumasa', stats: gearEntries('SerpentineSeeker') }),
    extra: (on) => [
      windswept,
      cond('SerpentineSeeker', 'Harumasa', 'energyConsumed', +on),
    ],
    direct: [
      ['Harumasa', 'standardDmgInst', defGain(0.28)],
      ['Harumasa', 'BasicAttackCloudPiercer_0', 1], // Physical
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalySquadHits('Harumasa', 'electric'),
  },
])
