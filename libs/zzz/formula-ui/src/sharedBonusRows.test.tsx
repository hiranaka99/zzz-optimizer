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

/** Gear, its wearer, its settings, and the rows it then shows */
type SheetCase<Key> = [Key, CharacterKey, Record<string, number>, string[]]

// Values are of Phase 1, from phaseDescs[0] of
// dm-localization/assets/locales/en/wengine_<key>_gen.json (3.4)
const wengineCases: SheetCase<WengineKey>[] = [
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
      'Squad DMG Bonus 20%',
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
  [
    'RiotSuppressorMarkVI',
    'ZhuYuan',
    { charge: 1 },
    ['CRIT Rate 15%', 'Basic Attack and Dash Attack Ether DMG Bonus 35%'],
  ],
  // A Fire Aftershock triggers it, but the row covers every direct hit
  [
    'BellicoseBlaze',
    'OrphieMagus',
    { fire_aftershocks: 2 },
    ['CRIT Rate 20%', 'Direct DMG DEF Ignore 30%'],
  ],
  // Attributes keep a row each
  [
    'BlazingLaurel',
    'Lighter',
    { quickOrPerfectAssistUsed: 1, wilt: 20 },
    ['Impact 25%', 'Squad Ice CRIT DMG 30%', 'Squad Fire CRIT DMG 30%'],
  ],
  [
    'AngelInTheShell',
    'Aria',
    { onFieldOrSpecialUsed: 1, enemyAnomaly: 1 },
    [
      'Anomaly Proficiency 90',
      'Attribute Anomaly and Disorder DMG Bonus 10%',
      'DMG Bonus 20%',
    ],
  ],
  [
    'JoyauDore',
    'Velina',
    { windExSpecialUsed: 2 },
    [
      'Anomaly Proficiency 70',
      'Vortex and Windswept DMG Bonus 14.0%',
      'Squad Anomaly Proficiency 60',
    ],
  ],
  // A stat of its own, which the row explains (#773)
  [
    'DemaraBatteryMarkII',
    'Anby',
    { dodgeCounterOrAssistHit: 1 },
    [
      'Electric DMG Bonus 15%',
      'Energy Generation Rate Not part of Energy Regen 18%',
    ],
  ],
  [
    'SpringEmbrace',
    'Ben',
    { when_attacked: 1 },
    [
      'DMG Taken Reduction 7.5%',
      'Squad Energy Generation Rate Not part of Energy Regen 10%',
    ],
  ],
  // The title says that the whole squad gets it (#719, #778)
  [
    'WeepingCradle',
    'Rina',
    { offField: 1, attack: 1, stacks: 6 },
    ['Energy Regen 0.600', 'Squad DMG Bonus 20.2%'],
  ],
  [
    'TheVault',
    'Nicole',
    { ether_hit: 1 },
    ['Squad DMG Bonus 15%', 'Energy Regen 0.500'],
  ],
  [
    'UnfetteredGameBall',
    'Nicole',
    { anomaly_counter: 1 },
    ['Squad CRIT Rate 12%'],
  ],
]

// Values from desc4 of dm-localization/assets/locales/en/disc_<key>_gen.json (3.4)
const discCases: SheetCase<DiscSetKey>[] = [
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
  // The title says that the whole squad gets it (#719)
  [
    'ProtoPunk',
    'Ben',
    { def_assist_or_evasive_assist: 1 },
    ['Squad DMG Bonus 15%'],
  ],
]

setupVelinaSheet([
  ...[...wengineCases, ...discCases].map(([, wearer]) => wearer),
  'Billy',
  'Lucia',
])
beforeAll(async () => {
  addSourceNames()
  await loadTeamSheets(
    [],
    wengineCases.map(([key]) => key)
  )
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

const rowText = (row: Element) =>
  [...row.children]
    .map((part) => part.textContent)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

/** The titles and values of the bonuses on a sheet, e.g. `CRIT Rate 15%` */
const rowsOf = (container: HTMLElement) =>
  [...container.querySelectorAll('li')]
    .map(rowText)
    // Joyau Dore has an empty row, for a control that only some wearers get
    .filter((row) => row && !/^(Duration|Cooldown|CD)/i.test(row))

/** The on/off settings of a sheet and its bonuses, from top to bottom */
const settingsAndRowsOf = (container: HTMLElement) =>
  [...container.querySelectorAll('button[aria-pressed], li')].map((element) =>
    element.matches('button')
      ? `[${element.textContent?.trim()}]`
      : rowText(element)
  )

function renderWengine(
  key: WengineKey,
  wearer: CharacterKey,
  conds: Record<string, number>
) {
  const setup: Setup = {
    member: wengineTagMapNodeEntries(engine(key)),
    team: conditionals(key, wearer, conds),
  }
  return render(
    <VelinaSheet main={wearer} calc={calc(wearer, setup)}>
      <WengineSheetDisplay wengine={engine(key) as never} />
    </VelinaSheet>
  )
}

it.each(wengineCases)(
  '%s shows each bonus as one row',
  async (key, wearer, conds, expected) => {
    const { container } = renderWengine(key, wearer, conds)
    // The names load after the first render
    await waitFor(() => expect(rowsOf(container)).toEqual(expected))
  }
)

// The equipper gains one buff, and only its DMG Bonus needs an afflicted enemy
// (3.4, https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/14150.json#L98)
describe('Angel in the Shell lists each bonus under the setting that turns it on', () => {
  const onField =
    '[Equipper comes on-field or uses a Special Attack or EX Special Attack]'
  const enemyAfflicted = '[Enemy afflicted with Attribute Anomaly]'

  it.each<[string, Record<string, number>, string[]]>([
    [
      'only the on-field setting',
      { onFieldOrSpecialUsed: 1 },
      [
        'Anomaly Proficiency 90',
        onField,
        'Attribute Anomaly and Disorder DMG Bonus 10%',
        enemyAfflicted,
      ],
    ],
    [
      'both settings',
      { onFieldOrSpecialUsed: 1, enemyAnomaly: 1 },
      [
        'Anomaly Proficiency 90',
        onField,
        'Attribute Anomaly and Disorder DMG Bonus 10%',
        enemyAfflicted,
        'DMG Bonus 20%',
      ],
    ],
  ])('with %s on', async (_, conds, expected) => {
    const { container } = renderWengine('AngelInTheShell', 'Aria', conds)
    // The names load after the first render
    await waitFor(() => expect(settingsAndRowsOf(container)).toEqual(expected))
  })
})

function renderDisc(
  key: DiscSetKey,
  wearer: CharacterKey,
  conds: Record<string, number>
) {
  const setup: Setup = {
    member: discTagMapNodeEntries({}, { [key]: 4 }),
    team: conditionals(key, wearer, conds),
  }
  return render(
    <VelinaSheet main={wearer} calc={calc(wearer, setup)}>
      <DiscSheetDisplay setKey={key} />
    </VelinaSheet>
  )
}

it.each(discCases)(
  '4-piece %s shows each bonus as one row',
  async (key, wearer, conds, expected) => {
    const { container } = renderDisc(key, wearer, conds)
    // The names load after the first render
    await waitFor(() => expect(rowsOf(container)).toEqual(expected))
  }
)

// 3.4, https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/33500.json#L5
describe('White Water Ballad lists each bonus under the setting that turns it on', () => {
  const inVeil =
    '[Equipper is inside an Ether Veil without its own setting, or left any Ether Veil less than 15s ago]'
  const inVeilCrit = 'CRIT Rate inside any Ether Veil 10%'
  const activates = '[Equipper activates or extends Ether Veil]'

  it.each<[string, Record<string, number>, string[]]>([
    ['no setting', {}, [inVeil, activates]],
    [
      'only the Ether Veil setting',
      { inEtherVeil: 1 },
      [inVeil, inVeilCrit, activates],
    ],
    [
      'only the setting for activating one',
      { activateExtendVeil: 1 },
      [inVeil, activates, 'CRIT Rate 10%', 'Combat ATK% 10%'],
    ],
    [
      'both settings',
      { inEtherVeil: 1, activateExtendVeil: 1 },
      [inVeil, inVeilCrit, activates, 'CRIT Rate 10%', 'Combat ATK% 10%'],
    ],
  ])('with %s on', async (_, conds, expected) => {
    const { container } = renderDisc('WhiteWaterBallad', 'Billy', conds)
    // The names load after the first render
    await waitFor(() => expect(settingsAndRowsOf(container)).toEqual(expected))
  })
})

describe('the damage tooltip names the bonus as its sheet does', () => {
  it.each<
    [string, CharacterKey, string, RegExp, TagMapNodeEntries, string, Setup?]
  >([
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
    [
      'White Water Ballad in a squad member’s Ether Veil',
      'Billy',
      'BasicAttackFullFirepower_0',
      /CRIT Rate/,
      discTagMapNodeEntries({}, { WhiteWaterBallad: 4 }),
      'White Water Ballad · 4-Set CRIT Rate inside any Ether Veil 10%',
      {
        squad: ['Lucia'],
        team: [conditionalEntries('Lucia', 'Lucia', null)('etherVeil', 1)],
      },
    ],
    [
      'White Water Ballad when the equipper activates an Ether Veil',
      'Billy',
      'BasicAttackFullFirepower_0',
      /CRIT Rate/,
      discTagMapNodeEntries({}, { WhiteWaterBallad: 4 }),
      'White Water Ballad · 4-Set Equipper activates or extends Ether Veil 10%',
      {
        team: conditionals('WhiteWaterBallad', 'Billy', {
          activateExtendVeil: 1,
        }),
      },
    ],
  ])('for %s', (_, wearer, hit, stat, member, expected, setup) => {
    const { sources } = openPanel(wearer, hit, {
      ...setup,
      member: [...member, ownBuff.initial.common_dmg_.add(0.01)],
    })
    expect(sources(stat)).toContain(expected)
  })
})
