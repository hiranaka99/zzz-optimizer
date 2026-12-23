import type {
  CharacterKey,
  DiscSetKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import type { TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  conditionalEntries,
  discTagMapNodeEntries,
  ownBuff,
  wengineTagMapNodeEntries,
} from '@genshin-optimizer/zzz/formula'
import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupVelinaSheet, VelinaSheet } from './char/velinaTestFixture'
import { DiscSheetDisplay } from './disc/components'
import { addSourceNames, calc, openPanel, type Setup } from './formulaTestUtils'
import { loadTeamSheets } from './teamSheets'
import { WengineSheetDisplay } from './wengine/components'

const wengines = [
  'PeacekeeperSpecialized',
  'RoaringFurnace',
  'TremorTrigramVessel',
  'CordisGermina',
  'HeartstringNocturne',
  'QingmingBirdcage',
  'BlazingLaurel',
  'AngelInTheShell',
  'JoyauDore',
] as const satisfies WengineKey[]
const wearers: CharacterKey[] = [
  'Seth',
  'JuFufu',
  'PanYinhu',
  'Seed',
  'Evelyn',
  'Yixuan',
  'Lighter',
  'Aria',
  'Velina',
  'Burnice',
  'Ellen',
  'Anby',
  'Miyabi',
]

setupVelinaSheet(wearers)
beforeAll(async () => {
  addSourceNames()
  await loadTeamSheets([], [...wengines])
})
afterEach(cleanup)

const conditionals = (
  sheet: WengineKey | DiscSetKey,
  wearer: CharacterKey,
  conds: Record<string, number>
): TagMapNodeEntries =>
  Object.entries(conds).map(([name, value]) =>
    conditionalEntries(sheet, wearer, null)(name, value)
  )

const engine = (key: WengineKey, phase: 1 | 2 | 3 | 4 | 5 = 1) =>
  ({ key, level: 60, modification: 5, phase }) as const

/** The titles and values of the bonuses on a sheet, e.g. `CRIT Rate 15%` */
const rowsOf = (container: HTMLElement) =>
  [...container.querySelectorAll('li')]
    .map((row) =>
      [...row.children]
        .map((part) => part.textContent)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    // The last is where Joyau Dore's own control goes
    .filter((row) => row && !/^(Duration|Cooldown|CD)/i.test(row))

// Values are of Phase 1, from phaseDescs[0] of
// dm-localization/assets/locales/en/wengine_<key>_gen.json (3.4)
it.each<[WengineKey, CharacterKey, Record<string, number>, string[]]>([
  [
    'PeacekeeperSpecialized',
    'Seth',
    { shielded: 1 },
    [
      'Energy Regen 0.400',
      'EX Special Attack and Assist Follow-Up Anomaly Buildup increase 36%',
    ],
  ],
  [
    'RoaringFurnace',
    'JuFufu',
    { chainOrUlt: 2 },
    [
      'EX Special Attack, Chain Attack and Ultimate Daze Increase 28.0%',
      'Fire DMG Bonus 20%',
    ],
  ],
  [
    'TremorTrigramVessel',
    'PanYinhu',
    {},
    ['EX Special Attack and Ultimate DMG Bonus 25%'],
  ],
  [
    'CordisGermina',
    'Seed',
    { basic_exSpecial_used: 2 },
    [
      'CRIT Rate 15%',
      'Electric DMG Bonus 25%',
      'Basic Attack and Ultimate DEF Ignore 20%',
    ],
  ],
  [
    'HeartstringNocturne',
    'Evelyn',
    { heartstring: 2 },
    ['CRIT DMG 50%', 'Chain Attack and Ultimate Fire RES Ignore 25%'],
  ],
  [
    'QingmingBirdcage',
    'Yixuan',
    { qingmingCompanionStacks: 2 },
    [
      'CRIT Rate 20%',
      'Ether DMG Bonus 16%',
      'Ultimate and EX Special Attack Ether Sheer DMG Bonus 20%',
    ],
  ],
  // Attributes keep a row each
  [
    'BlazingLaurel',
    'Lighter',
    { quickOrPerfectAssistUsed: 1, wilt: 20 },
    ['Impact 25%', 'Ice CRIT DMG 30%', 'Fire CRIT DMG 30%'],
  ],
  [
    'AngelInTheShell',
    'Aria',
    { onFieldOrSpecialUsed: 1, enemyAnomaly: 1 },
    [
      'Anomaly Proficiency 90',
      'DMG Bonus 20%',
      'Attribute Anomaly and Disorder DMG Bonus 10%',
    ],
  ],
  [
    'JoyauDore',
    'Velina',
    { windExSpecialUsed: 2 },
    [
      'Anomaly Proficiency 70',
      'Vortex and Windswept DMG Bonus 14.0%',
      'Anomaly Proficiency 60',
    ],
  ],
])('%s shows each bonus as one row', async (key, wearer, conds, expected) => {
  const setup: Setup = {
    member: wengineTagMapNodeEntries(engine(key)),
    team: conditionals(key, wearer, conds),
  }
  const { container } = render(
    <VelinaSheet main={wearer} calc={calc(wearer, setup)}>
      <WengineSheetDisplay wengine={engine(key) as never} />
    </VelinaSheet>
  )
  // The names load after the first render
  await waitFor(() => expect(rowsOf(container)).toEqual(expected))
})

// Values from desc4 of dm-localization/assets/locales/en/disc_<key>_gen.json (3.4)
it.each<[DiscSetKey, CharacterKey, Record<string, number>, string[]]>([
  [
    'ShockstarDisco',
    'Anby',
    {},
    ['Basic Attack, Dash Attack and Dodge Counter Daze Increase 20%'],
  ],
  [
    'PolarMetal',
    'Ellen',
    { freeze_shatter: 1 },
    ['Basic Attack and Dash Attack DMG Bonus 40%'],
  ],
  [
    'ChaosJazz',
    'Burnice',
    { while_off_field: 1 },
    [
      // Attributes keep a row each
      'Fire DMG Bonus 15%',
      'Electric DMG Bonus 15%',
      'EX Special Attack and Assist Attack DMG Bonus 20%',
    ],
  ],
  [
    'NotesFromTheChained',
    'Miyabi',
    { triggersAbloom: 1, triggersFreeze: 1 },
    ['Anomaly Proficiency 48', 'Attribute Anomaly and Disorder DMG Bonus 16%'],
  ],
])(
  '4-piece %s shows each bonus as one row',
  async (key, wearer, conds, expected) => {
    const setup: Setup = {
      member: discTagMapNodeEntries({}, { [key]: 4 }),
      team: conditionals(key, wearer, conds),
    }
    const { container } = render(
      <VelinaSheet main={wearer} calc={calc(wearer, setup)}>
        <DiscSheetDisplay setKey={key} />
      </VelinaSheet>
    )
    // The names load after the first render
    await waitFor(() => expect(rowsOf(container)).toEqual(expected))
  }
)

describe('the damage tooltip names the bonus as its sheet does', () => {
  it.each<[string, CharacterKey, string, RegExp, TagMapNodeEntries, string]>([
    [
      'a W-Engine',
      'PanYinhu',
      'EXSpecialAttackMountainousPulseStrike_0',
      /DMG Bonus/,
      wengineTagMapNodeEntries(engine('TremorTrigramVessel')),
      'Tremor Trigram Vessel · Meridian Mapping EX Special Attack and Ultimate DMG Bonus 25%',
    ],
    [
      'a Drive Disc set',
      'Ellen',
      'BasicAttackSawTeethTrimming_0',
      /DMG Bonus/,
      discTagMapNodeEntries({}, { PolarMetal: 4 }),
      'Polar Metal · 4-Set Basic Attack and Dash Attack DMG Bonus 20%',
    ],
  ])('for %s', (_, wearer, hit, stat, member, expected) => {
    const { sources } = openPanel(wearer, hit, {
      member: [...member, ownBuff.initial.common_dmg_.add(0.01)],
    })
    expect(sources(stat)).toContain(expected)
  })
})
