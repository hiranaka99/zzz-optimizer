import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { SquadMember } from '../char/testSquad'
import {
  characterId,
  defGain,
  phoenix,
  resGain,
  testSharedIgnores,
  windswept,
} from './testIgnoreTable'

const extra = () => [windswept]

const promeia = (mindscape: number, guilt = false): SquadMember => ({
  key: 'Promeia',
  mindscape,
  conds: {
    presumptionOfGuilt: +guilt,
    mercilessJudgmentAbloom: 1,
    hangingJudgmentAbloom: 1,
    glaciatingImpalementAbloom: 1,
  },
})

/** Promeia's Abloom hits below Mindscape 6 */
const promeiaHits = [
  'mercilessJudgmentAbloomDmg',
  'hangingJudgmentAbloomDmg',
  'glaciatingImpalementAbloomDmg',
] as const

const phoenixAblooms = { basicAbloom: 1, ultAbloom: 1, m4Abloom: 1 }

/** Velina, who makes a Wind Abloom and owns the Vortex of Promeia's Ice */
const velina: SquadMember = {
  key: 'Velina',
  conds: { windAbloom: 2, vortexContributor: characterId('Promeia') },
}

/** Aria, whose Perfect Pitch turns Promeia's Ice into Abloom */
const aria: SquadMember = {
  key: 'Aria',
  conds: { abloomContributor: characterId('Promeia') },
}

/** Remielle, whose ordinary Luminize consumes Promeia's Ice */
const remielle: SquadMember = {
  key: 'Remielle',
  conds: {
    voidflareContributor: characterId('Promeia'),
    storedVoidflares: 1,
  },
}

/** Everything that isn't Abloom. Presumption of Guilt must leave it alone. */
const noAbloom = [
  ['Promeia', 'anomalyDmgInst', 1], // Freeze
  ['Promeia', 'disorderDmgInst_ice', 1],
  ['Piper', 'anomalyDmgInst', 1], // Assault
  ['Piper', 'disorderDmgInst_physical', 1],
] as const

// Values: HakushinData c89ce79, character/1541.json#L1623 and #L1733 (3.4).
// "When any squad member triggers Abloom on a target with Presumption of
// Guilt, it ignores 40% of the target's DEF", and M1 adds 20%.
testSharedIgnores([
  ...[
    { mindscape: 0, name: 'ability_abloom_defIgn_', value: 0.4, total: 0.4 },
    { mindscape: 1, name: 'm1_abloom_defIgn_', value: 0.2, total: 0.6 },
  ].flatMap(({ mindscape, name, value, total }) => [
    {
      source: `Promeia M${mindscape} Presumption of Guilt, squad Abloom`,
      listed: ['Promeia', name, value] as const,
      squad: (on: boolean) => [
        promeia(mindscape, on),
        { key: 'Piper' } as const,
        { ...phoenix, mindscape: 4, conds: phoenixAblooms },
      ],
      direct: [
        ['Promeia', 'standardDmgInst', 1],
        ['Piper', 'standardDmgInst', 1],
      ] as const,
      anomaly: [
        ...(['Promeia', 'Piper', 'Phoenix'] as const).flatMap((member) =>
          [...promeiaHits, 'basicAbloomDmg', 'ultAbloomDmg', 'm4AbloomDmg'].map(
            (hit) => [member, hit, defGain(total)] as const
          )
        ),
        ...noAbloom,
      ],
    },
    ...(
      [
        ['Vivian', 0, { abloom: 'coreAbloomDmg' }],
        ['Burnice', 0, { abloom: 'exSpecialAbloomDmg' }],
        ['Grace', 0, { abloom: 'grenadeAbloomDmg' }],
        [
          'NangongYu',
          6,
          {
            vibratoStacks: 'vibratoAbloomDmg',
            vibratoModifiedStacks: 'vibratoModifiedAbloomDmg',
          },
        ],
      ] as [CharacterKey, number, Record<string, string>][]
    ).map(([owner, ownerMindscape, hits]) => ({
      source: `Promeia M${mindscape} Presumption of Guilt, ${owner}'s Abloom`,
      listed: ['Promeia', name, value] as const,
      squad: (on: boolean) => [
        promeia(mindscape, on),
        { key: 'Piper' } as const,
        {
          key: owner,
          mindscape: ownerMindscape,
          potential: 1,
          conds: Object.fromEntries(
            Object.keys(hits).map((setting) => [setting, 1])
          ),
        },
      ],
      direct: [[owner, 'standardDmgInst', 1]] as const,
      anomaly: [
        ...(['Promeia', 'Piper', owner] as const).flatMap((member) =>
          Object.values(hits).map(
            (hit) => [member, hit, defGain(total)] as const
          )
        ),
        [owner, 'anomalyDmgInst', 1] as const,
        ...(owner === 'NangongYu'
          ? [[owner, 'polarityDisorder_dmg', 1] as const]
          : []),
        ...noAbloom,
      ],
    })),
    {
      source: `Promeia M${mindscape} Presumption of Guilt, Aria's and Velina's Abloom`,
      listed: ['Promeia', name, value] as const,
      squad: (on: boolean) => [promeia(mindscape, on), aria, velina],
      extra,
      direct: [
        ['Aria', 'standardDmgInst', 1],
        ['Velina', 'standardDmgInst', 1],
      ] as const,
      anomaly: [
        ['Aria', 'perfectPitchAbloomDmg', defGain(total)],
        ['Velina', 'windAbloomDmg', defGain(total)],
        ['Aria', 'anomalyDmgInst', 1],
        ['Velina', 'anomalyDmgInst', 1],
        ['Promeia', 'vortexDmgInst_ice', 1],
        ['Velina', 'vortexDmgInst_ice', 1],
      ] as const,
    },
    {
      source: `Promeia M${mindscape} Presumption of Guilt, Luminize and Polarity Disorder`,
      listed: ['Promeia', name, value] as const,
      squad: (on: boolean) => [
        promeia(mindscape, on),
        remielle,
        { key: 'Kafka' } as const,
      ],
      direct: [['Remielle', 'standardDmgInst', 1]] as const,
      anomaly: [
        ['Promeia', 'hangingJudgmentAbloomDmg', defGain(total)],
        ['Remielle', 'assist_luminize_dmg', 1],
        ['Kafka', 'basic_polarityDisorder_dmg', 1],
      ] as const,
    },
  ]),
  {
    source: "Promeia M6 Presumption of Guilt, Mindscape 6's Abloom",
    listed: ['Promeia', 'm1_abloom_defIgn_', 0.2],
    squad: (on) => [promeia(6, on), { key: 'Piper' }],
    direct: [['Promeia', 'standardDmgInst', 1]],
    anomaly: [
      ['Promeia', 'promeiaM6AbloomDmg', defGain(0.6)],
      ['Piper', 'promeiaM6AbloomDmg', defGain(0.6)],
    ],
  },
  {
    source: 'Phoenix M6 with Presumption of Guilt',
    listed: ['Phoenix', 'm6_abloom_defIgn_', 0.4],
    squad: (on) => [
      promeia(0, true),
      aria,
      { ...phoenix, mindscape: on ? 6 : 5 },
    ],
    direct: [['Promeia', 'standardDmgInst', 1]],
    anomaly: [
      ['Promeia', 'ultAbloomDmg', defGain(0.8) / defGain(0.4)],
      // Phoenix's M6 covers only Phoenix's own Ablooms
      ['Promeia', 'hangingJudgmentAbloomDmg', 1],
      ['Aria', 'perfectPitchAbloomDmg', 1],
    ],
  },
  // Mindscape 6: "Attribute Anomaly DMG and Disorder DMG dealt by Promeia
  // ignore 15% of enemies' All-Attribute DMG RES." It doesn't need the
  // Additional Ability, so the first squad has no other Anomaly or Support.
  {
    source: 'Promeia M6 without the Additional Ability',
    listed: ['Promeia', 'm6_resIgn_', 0.15],
    squad: (on) => [promeia(on ? 6 : 5), { key: 'Ellen' }],
    direct: [
      ['Promeia', 'standardDmgInst', 1],
      ['Ellen', 'standardDmgInst', 1],
    ],
    anomaly: [
      ['Promeia', 'anomalyDmgInst', resGain(0.15)], // Freeze
      ['Promeia', 'disorderDmgInst_ice', resGain(0.15)],
      ['Ellen', 'anomalyDmgInst', 1],
      ['Ellen', 'disorderDmgInst_ice', 1],
    ],
  },
  {
    source: 'Promeia M6 with Abloom',
    listed: ['Promeia', 'm6_resIgn_', 0.15],
    squad: (on) => [promeia(on ? 6 : 5), { key: 'Piper' }, phoenix],
    direct: [['Piper', 'standardDmgInst', 1]],
    anomaly: [
      ['Promeia', 'hangingJudgmentAbloomDmg', resGain(0.15)],
      ['Promeia', 'ultAbloomDmg', resGain(0.15)],
      ['Piper', 'anomalyDmgInst', 1],
      ['Piper', 'disorderDmgInst_physical', 1],
      ['Piper', 'hangingJudgmentAbloomDmg', 1],
      ['Piper', 'ultAbloomDmg', 1],
    ],
  },
  {
    // Aria and Velina deal these with the Anomaly that Promeia built up
    source: "Promeia M6, teammates' damage from Promeia's Anomaly",
    listed: ['Promeia', 'm6_resIgn_', 0.15],
    squad: (on) => [promeia(on ? 6 : 5), aria, velina],
    extra,
    direct: [['Aria', 'standardDmgInst', 1]],
    anomaly: [
      ['Promeia', 'anomalyDmgInst', resGain(0.15)],
      ['Aria', 'perfectPitchAbloomDmg', 1],
      ['Velina', 'windAbloomDmg', 1],
      ['Promeia', 'vortexDmgInst_ice', 1],
      ['Velina', 'vortexDmgInst_ice', 1],
    ],
  },
])
