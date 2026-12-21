import type {
  AttributeKey,
  CharacterKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { allStats } from '@genshin-optimizer/zzz/stats'
import type { SquadMember } from '../char/testSquad'
import { conditionalEntries, ownBuff } from '../util'
import {
  defGain,
  type ListedHit,
  resGain,
  testDirectIgnores,
  wengine,
  wengineStatsOnly,
} from './testIgnoreTable'

const id = (key: CharacterKey) => Number(allStats.char[key].id)
const windswept = conditionalEntries('anomaly', 'Velina', null)('windswept', 1)

/** Sets a W-Engine's conditional for its wearer */
const cond = (
  key: WengineKey,
  wearer: CharacterKey,
  name: string,
  value: number
) => conditionalEntries(key, wearer, null)(name, value)

/**
 * The wearer with Velina, who owns the Vortex the wearer contributes to, and
 * Phoenix, whose Ultimate triggers the wearer's Abloom
 */
const squadOf = (wearer: SquadMember): SquadMember[] => [
  wearer,
  { key: 'Velina', conds: { vortexContributor: id(wearer.key) } },
  { key: 'Phoenix', conds: { ultAbloom: 1 } },
]
/** The wearer's Anomaly damage in `squadOf` */
const anomalies = (
  wearer: CharacterKey,
  attribute: AttributeKey
): ListedHit[] => [
  [wearer, 'anomalyDmgInst'],
  [wearer, `disorderDmgInst_${attribute}`],
  [wearer, `vortexDmgInst_${attribute}`],
  [wearer, 'abloomDmgInst'],
]

/** `squadCalculator` gives the enemy 10% Fire RES */
const fireRes = 0.1

// Values: HakushinData weapon/<id>.json (3.4), phase 1. Hooks: #378
testDirectIgnores([
  // 14163
  {
    source: 'Incarcerating Grip',
    listed: ['Severian', 'cond_wind_resIgn_', 0.15],
    // Severian owns the Vortex and builds the Windswept that Velina's Abloom
    // uses. Evelyn wears the W-Engine too, but deals no Wind DMG.
    squad: (on) => {
      // The conditional also gives ATK, so give the same ATK without it
      const stats = [
        ...wengine('IncarceratingGrip'),
        ownBuff.combat.atk_.add(on ? 0 : 0.1),
      ]
      return [
        { key: 'Severian', stats },
        {
          key: 'Velina',
          conds: {
            windAbloom: 2,
            vortexOwner: id('Severian'),
            windContributor: id('Severian'),
            vortexContributor: id('Evelyn'),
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
      squadOf({
        key: 'Koleda',
        stats: (on ? wengine : wengineStatsOnly)('ChiefSidekick'),
      }),
    extra: () => [windswept],
    direct: [
      ['Koleda', 'standardDmgInst', resGain(0.15, fireRes)],
      ['Koleda', 'BasicAttackSmashNBash_0', 1], // Physical
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalies('Koleda', 'fire'),
  },
  // 14143
  {
    source: 'Cloudcleave Radiance',
    listed: ['Billy', 'passive_physical_resIgn_', 0.2],
    squad: (on) =>
      squadOf({
        key: 'Billy',
        stats: (on ? wengine : wengineStatsOnly)('CloudcleaveRadiance'),
      }),
    extra: () => [windswept],
    direct: [
      ['Billy', 'standardDmgInst', resGain(0.2)],
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalies('Billy', 'physical'),
  },
  {
    source: 'Cloudcleave Radiance on an Ice wearer',
    listed: ['Ellen', 'passive_physical_resIgn_', 0.2],
    squad: (on) =>
      squadOf({
        key: 'Ellen',
        stats: (on ? wengine : wengineStatsOnly)('CloudcleaveRadiance'),
      }),
    extra: () => [windswept],
    direct: [
      ['Ellen', 'standardDmgInst', 1],
      ['Ellen', 'BasicAttackSawTeethTrimming_0', resGain(0.2)], // Physical
    ],
    anomaly: anomalies('Ellen', 'ice'),
  },
  // 14155
  {
    source: 'Sol Exuvia',
    listed: ['Pyrois', 'cond_ether_resIgn_', 0.16],
    squad: () => squadOf({ key: 'Pyrois', stats: wengine('SolExuvia') }),
    extra: (on) => [windswept, cond('SolExuvia', 'Pyrois', 'eclipse', +on)],
    direct: [
      ['Pyrois', 'standardDmgInst', resGain(0.16)],
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalies('Pyrois', 'ether'),
  },
  // 14159
  {
    source: 'Knightâ€™s Extolment',
    listed: ['Ellen', 'cond_ice_resIgn_', 0.2],
    squad: () => squadOf({ key: 'Ellen', stats: wengine('KnightsExtolment') }),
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
    anomaly: anomalies('Ellen', 'ice'),
  },
  // 14129
  {
    source: 'Myriad Eclipse',
    listed: ['Hugo', 'deathSentence_defIgn_', 0.25],
    squad: () => squadOf({ key: 'Hugo', stats: wengine('MyriadEclipse') }),
    extra: (on) => [
      windswept,
      cond('MyriadEclipse', 'Hugo', 'deathSentence', +on),
    ],
    direct: [
      ['Hugo', 'standardDmgInst', defGain(0.25)],
      ['Hugo', 'BasicAttackDarkAbyssQuartet_0', defGain(0.25)], // Physical
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalies('Hugo', 'ice'),
  },
  // 14152
  {
    source: 'Serpentine Seeker',
    listed: ['Harumasa', 'cond_electric_defIgn_', 0.28],
    squad: () =>
      squadOf({ key: 'Harumasa', stats: wengine('SerpentineSeeker') }),
    extra: (on) => [
      windswept,
      cond('SerpentineSeeker', 'Harumasa', 'energyConsumed', +on),
    ],
    direct: [
      ['Harumasa', 'standardDmgInst', defGain(0.28)],
      ['Harumasa', 'BasicAttackCloudPiercer_0', 1], // Physical
      ['Phoenix', 'standardDmgInst', 1],
    ],
    anomaly: anomalies('Harumasa', 'electric'),
  },
])
