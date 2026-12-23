import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import {
  conditionalEntries,
  loadedSheetEntries,
  registeredBuffName,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { isTagTitleElement } from '../components/TagTitle'
import type { Setup } from '../formulaTestUtils'
import { calc } from '../formulaTestUtils'
import { charSheets, loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

setupVelinaSheet([])

type Case = Omit<Setup, 'mindscape'> & {
  key: CharacterKey
  /** Rows whose bonus covers only certain hits */
  labels: string[]
  /** Rows whose bonus covers every hit of the type they name */
  generic?: string[]
}

// Each label names the hits its formula covers. The skill names are from
// HakushinData c89ce79 (ZZZ 3.4)
const cases: Case[] = [
  {
    key: 'Alice',
    labels: [
      'Basic Attack: Celestial Overture (enhanced 5th hit) Anomaly Buildup increase',
    ],
  },
  {
    key: 'Anby',
    team: [conditionalEntries('enemy', 'Anby', null)('isStunned', 1)],
    labels: ['Basic Attack: Thunderbolt DMG Bonus'],
  },
  {
    key: 'Banyue',
    conds: { tremor: 1 },
    labels: [
      "EX Special Attack: Lion's Roar and Mountain Tremor (including Wrath) Sheer DMG Bonus",
      'Basic Attack: Toppling Mountain and Crushing Peaks Sheer DMG Bonus',
      "EX Special Attack: Lion's Roar - Wrath and Mountain Tremor - Wrath DMG Bonus",
      'Basic Attack: Toppling Mountain and Crushing Peaks DMG Bonus',
    ],
  },
  {
    key: 'Burnice',
    squad: ['Caesar'],
    labels: [
      'Basic Attack: Mixed Flame Blend, EX Special Attack and Afterburn Fire Anomaly Buildup Increase',
    ],
  },
  {
    key: 'Claret',
    conds: { perfectDodge: 1 },
    labels: [
      'Basic Attack: Bloodbloom Oath - Starforging (3rd hit) and Subduing Axe DMG Bonus',
      'Basic Attack: Bloodbloom Oath - Starforging (3rd hit) DMG Bonus',
    ],
    generic: ['Chain DMG Bonus', 'Ultimate DMG Bonus'],
  },
  {
    key: 'Ellen',
    potential: 1,
    conds: { feast_begins: 1 },
    labels: [
      'Basic Attack: Flash Freeze Trimming and, from Potential Lv. 1, Glacial Blade Wave and Icy Blade CRIT DMG',
      'Dash Attack: Arctic Ambush (Charged Scissors) CRIT DMG',
      'Dash Attack: Arctic Ambush (Charged Scissors) DMG Bonus',
    ],
    generic: ['Chain CRIT DMG', 'Ultimate CRIT DMG'],
  },
  {
    key: 'Harumasa',
    potential: 2,
    conds: { gleaming_edge: 6, electro_blitz: 1, focus: 1 },
    labels: [
      'Dash Attack: Hiten no Tsuru - Slash and, from Potential Lv. 1, Chasing Thunder CRIT Rate',
      'Dash Attack: Hiten no Tsuru - Slash and, from Potential Lv. 1, Chasing Thunder CRIT DMG',
      'Dash Attack: Hiten no Tsuru - Slash and, from Potential Lv. 1, Chasing Thunder DMG Bonus',
    ],
    generic: ['Electric Dash Direct DMG RES Ignore'],
  },
  {
    key: 'Jane',
    potential: 6,
    labels: ["Jane's Assault CRIT DMG"],
  },
  {
    key: 'Kafka',
    conds: { no_electric_anomaly: 1, m6_after_ult: 1 },
    labels: [
      'EX Special Attack: Nocturne Hunt - Aria Anomaly Buildup increase',
      'Lightning Surge All-Attribute RES ignore',
      'EX Special Attack: Nocturne Hunt - Recitative and its Lightning Surge DEF ignore',
      'EX Special Attack: Nocturne Hunt - Recitative Anomaly Buildup increase',
    ],
  },
  {
    key: 'Koleda',
    potential: 1,
    conds: { furnaceFire: 1 },
    labels: [
      'Enhanced Basic Attack 2nd hit DMG Bonus',
      'Enhanced Basic Attack 2nd hit Daze Increase',
    ],
  },
  {
    key: 'Lucy',
    conds: { cheerOn: 1 },
    labels: ["Guard boars' additional ATK"],
  },
  {
    key: 'Lycaon',
    potential: 1,
    conds: { durationLeft: 1 },
    labels: [
      'Basic Attack: Moon Hunter (charged attacks) Daze Increase',
      'Assist Follow-Up: Vengeful Counterattack - Glacial Waltz Daze Increase',
    ],
  },
  {
    key: 'Manato',
    conds: { consumingHp_consecutiveStrikes: 1 },
    labels: [
      'Basic Attack: Blazing Wind - Misty Slash CRIT DMG',
      'Assist Follow-Up: Lone Shadow - Breaking Fang (consecutive slashes) CRIT DMG',
    ],
  },
  {
    key: 'OrphieMagus',
    labels: [
      'Special Attack: Corrosive Flash and EX Special Attack: Crimson Vortex, Heat Charge and Fiery Eruption Fire RES ignore',
      'EX Special Attack: Heat Charge and Ultimate: Dance With Fire DMG Bonus',
    ],
  },
  {
    key: 'Pulchra',
    labels: ['Special Attack: Rending Claw - Nightmare Shadow DMG Bonus'],
  },
  {
    key: 'Qingyi',
    conds: { flash_connect_consumed: 25, subjugation: 20 },
    labels: [
      'Basic Attack: Enchanted Moonlit Blossoms DMG Bonus',
      'Basic Attack: Enchanted Moonlit Blossoms Daze Increase',
      'Chain Attack DMG Bonus',
      'Basic Attack: Enchanted Moonlit Blossoms CRIT DMG',
    ],
  },
  {
    key: 'Roxy',
    labels: [
      "EX Special Attack: Don't Catch a Chill Daze increase",
      'Giant Windstorm DMG Multiplier (of its original value)',
      'Giant Windstorm Daze increase',
    ],
  },
  {
    key: 'Seed',
    squad: ['Soldier11'],
    labels: [
      'Basic Attack: Falling Petals - Slaughter and Downfall DMG Bonus',
      'Basic Attack: Falling Petals - Slaughter and Downfall Electric RES ignore',
      'Basic Attack: Falling Petals - Downfall CRIT DMG',
    ],
    generic: ['Ultimate DMG Bonus'],
  },
  {
    key: 'Seth',
    labels: [
      'Basic Attack: Lightning Strike - Electrified Electric Anomaly Buildup increase',
    ],
    generic: ['Defensive Assist Daze Increase'],
  },
  {
    key: 'Severian',
    labels: [
      "Final hit of Basic Attack: Azure Wind's Shadowhunt • Additional DMG Multiplier",
    ],
  },
  {
    key: 'Sunbringer',
    labels: [
      'Assist Follow-Up: Unfaltering Zeal and Unwavering Devotion Gash Buildup Rate',
      'Assist Follow-Up: Unfaltering Zeal and Unwavering Devotion DMG Bonus',
    ],
  },
  {
    key: 'Yanagi',
    labels: [
      'EX Special Attack: Gekka Ruten (thrust attack) Electric Anomaly Buildup increase',
    ],
  },
  {
    key: 'YeShunguang',
    labels: [
      // Shown again at Mindscape 4, which raises it
      'Enlightened Mind skills and Ultimates • Veil Vulnerability cap',
      'Enlightened Mind skills and Ultimates • Veil Vulnerability cap',
      'EX Special Attack: Enlightened Mind - Soaring Light DEF ignore',
      'Ultimate: Cleaving Heavens DEF ignore',
    ],
  },
  {
    key: 'Yuzuha',
    labels: [
      // Under both skills
      'Basic Attack: Sugarburst Sparkles (including Max) Anomaly Buildup increase',
      'Basic Attack: Sugarburst Sparkles (including Max) Anomaly Buildup increase',
    ],
  },
  {
    key: 'Zhao',
    conds: { chargeTime: 5 },
    labels: [
      'Basic Attack: Final Verdict Flat DMG Bonus',
      'Basic Attack: Final Verdict CRIT DMG',
    ],
    generic: [
      'Chain Flat DMG Bonus',
      'Assist Follow Up Flat DMG Bonus',
      'Ultimate CRIT DMG',
      'Chain CRIT DMG',
    ],
  },
]

it.each(cases)(
  'names the hits that the bonuses of $key cover',
  async ({ key, labels, generic = [], ...setup }) => {
    const [english, generated] = await Promise.all([
      import(`../../../localization/assets/locales/en/char_${key}.json`),
      import(`../../../dm-localization/assets/locales/en/char_${key}_gen.json`),
      loadTeamSheets([key, ...(setup.squad ?? [])], []),
    ])
    i18n.addResourceBundle('en', `char_${key}`, english.default)
    i18n.addResourceBundle('en', `char_${key}_gen`, generated.default)
    const view = render(
      <VelinaSheet main={key} calc={calc(key, { ...setup, mindscape: 6 })}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </VelinaSheet>
    )
    const expected = [...labels, ...generic]
    const shown = [...new Set(expected)].flatMap((label) =>
      view
        .queryAllByText(label)
        .filter((title) => title.closest('li'))
        .map(() => label)
    )
    expect(shown.sort()).toEqual(expected.sort())
  }
)

const typeKeys = ['damageType', 'skillType'] as const

/** Whether a stat with this tag covers a hit, judging by the tags alone */
const coversHit = (stat: Tag, hit: Tag) =>
  (!stat.attribute || stat.attribute === hit.attribute) &&
  typeKeys.every((key) => {
    const type = stat[`${key}1`]
    return !type || type === hit[`${key}1`] || type === hit[`${key}2`]
  })

/**
 * The buff rows of a sheet that are titled with only their stat, although the
 * buff leaves out some hits which that stat covers.
 */
function misleadingRows(key: CharacterKey) {
  const entries = loadedSheetEntries(key)!
  const hits = entries.flatMap(({ tag, value }) =>
    tag.qt === 'listing' && tag.q === 'formulas' && value.op === 'tag'
      ? (value.tag as Tag)
      : []
  )
  const buffed = new Map<string, (string | null | undefined)[]>()
  for (const { tag, value } of entries) {
    if (tag.et === 'display' || tag.qt === 'listing') continue
    const buff = registeredBuffName({ tag, value } as Parameters<
      typeof registeredBuffName
    >[0])
    if (buff) buffed.set(buff, [...(buffed.get(buff) ?? []), tag.name])
  }
  return Object.values(charSheets[key]!)
    .flatMap(({ documents }) => documents)
    .flatMap((doc) =>
      doc.type === 'fields'
        ? doc.fields
        : doc.type === 'conditional'
          ? (doc.conditional.fields ?? [])
          : []
    )
    .flatMap((field) => {
      if (!('fieldRef' in field) || !isTagTitleElement(field.title)) return []
      const stat = field.fieldRef as Tag
      const names = buffed.get(stat.name!) ?? []
      // An entry with no name covers more than one hit
      const limited = names.length > 0 && names.every(Boolean)
      return limited &&
        hits.some((hit) => coversHit(stat, hit) && !names.includes(hit.name))
        ? stat.name!
        : []
    })
}

// A failing row needs a label from `char_<key>.json`, see `buffFieldFor`
it.each(allCharacterKeys)(
  'has no hit-limited bonus titled with only its stat on the sheet of %s',
  async (key) => {
    await loadTeamSheets([key], [])
    expect(misleadingRows(key)).toEqual([])
  }
)
