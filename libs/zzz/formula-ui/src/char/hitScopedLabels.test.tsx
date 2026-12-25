import type { Document, Field } from '@genshin-optimizer/game-opt/sheet-ui'
import { isTagField } from '@genshin-optimizer/game-opt/sheet-ui'
import type { AnyNode } from '@genshin-optimizer/pando/engine'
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
  wholeType?: string[]
}

// The lines are the ZZZ 3.4 text of each bonus in HakushinData c89ce79. A label
// names what the formula covers, which the game data can widen or narrow. The
// formula has the source for that, e.g. for Harumasa's Mindscape 2.
const cases: Case[] = [
  // character/1401.json:1742
  {
    key: 'Alice',
    labels: [
      'Basic Attack: Celestial Overture (enhanced 5th hit) Anomaly Buildup increase',
    ],
  },
  // character/1011.json:1451
  {
    key: 'Anby',
    team: [conditionalEntries('enemy', 'Anby', null)('isStunned', 1)],
    labels: ['Basic Attack: Thunderbolt DMG Bonus'],
  },
  // character/1471.json:2296 and 2314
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
  // character/1171.json:1846
  {
    key: 'Burnice',
    squad: ['Caesar'],
    labels: [
      'Basic Attack: Mixed Flame Blend, EX Special Attack and Afterburn Fire Anomaly Buildup Increase',
    ],
  },
  // character/1611.json:2102 and 2140
  {
    key: 'Claret',
    conds: { perfectDodge: 1 },
    labels: [
      'Basic Attack: Bloodbloom Oath - Starforging (3rd hit) and Subduing Axe DMG Bonus',
      'Basic Attack: Bloodbloom Oath - Starforging (3rd hit) DMG Bonus',
    ],
    wholeType: ['Chain DMG Bonus', 'Ultimate DMG Bonus'],
  },
  // character/1191.json:2308 and 2358
  {
    key: 'Ellen',
    potential: 1,
    conds: { feast_begins: 1 },
    labels: [
      'Basic Attack: Flash Freeze Trimming CRIT DMG (also Glacial Blade Wave and Icy Blade from Potential Lv. 1)',
      'Dash Attack: Arctic Ambush (Charged Scissors) CRIT DMG',
      'Dash Attack: Arctic Ambush (Charged Scissors) DMG Bonus',
    ],
    wholeType: ['Chain CRIT DMG', 'Ultimate CRIT DMG'],
  },
  // character/1181.json:1603 and 1615
  {
    key: 'Grace',
    conds: { chargeConsumed: 1, fullZap: 1 },
    labels: [
      'Basic Attack: High-Pressure Spike and Dash Attack: Quick Inspection Energy Generation Rate',
      'Special Attack: Obstruction Removal DMG (2 grenades at 200% instead of 1)',
      'EX Special Attack: Supercharged Obstruction Removal DMG (3 grenades at 200% instead of 2)',
    ],
  },
  // character/1201.json:2010 and 2036
  {
    key: 'Harumasa',
    potential: 2,
    conds: { gleaming_edge: 6, electro_blitz: 1, focus: 1 },
    labels: [
      'Dash Attack: Hiten no Tsuru - Slash CRIT Rate (also Chasing Thunder from Potential Lv. 1)',
      'Dash Attack: Hiten no Tsuru - Slash CRIT DMG (also Chasing Thunder from Potential Lv. 1)',
      'Dash Attack: Hiten no Tsuru - Slash DMG Bonus (also Chasing Thunder from Potential Lv. 1)',
    ],
    wholeType: ['Electric Dash Direct DMG RES Ignore'],
  },
  // character/1291.json:1888, 1907, 1913 and 1937. The Additional Ability and
  // Mindscape 6 have the same label.
  {
    key: 'Hugo',
    squad: ['Ellen'],
    conds: { dark_abyss_reverb: 1 },
    labels: [
      'EX Special Attack: Soul Hunter - Punishment (Finishing Move) DMG Bonus',
      'EX Special Attack: Soul Hunter - Punishment (Finishing Move) DMG Bonus',
      'EX Special Attack: Soul Hunter - Punishment (Finishing Move) CRIT Rate',
      'EX Special Attack: Soul Hunter - Punishment (Finishing Move) CRIT DMG',
      'EX Special Attack: Soul Hunter - Punishment (Finishing Move) DEF ignore',
    ],
  },
  // character/1261.json:2040 and 2164
  {
    key: 'Jane',
    potential: 6,
    conds: { gnawed: 1 },
    labels: ["Jane's Assault CRIT DMG", 'DEF ignore, except for Disorder DMG'],
  },
  // character/1651.json:726, 1793 and 1823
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
  // character/1101.json:266
  {
    key: 'Koleda',
    potential: 1,
    conds: { furnaceFire: 1 },
    labels: [
      'Enhanced Basic Attack 2nd hit DMG Bonus',
      'Enhanced Basic Attack 2nd hit Daze Increase',
    ],
  },
  // character/1151.json:1772
  {
    key: 'Lucy',
    conds: { cheerOn: 1 },
    labels: ["Guard boars' additional ATK"],
  },
  // character/1141.json:2147
  {
    key: 'Lycaon',
    potential: 1,
    conds: { durationLeft: 1 },
    labels: [
      'Basic Attack: Moon Hunter (charged attacks) Daze Increase',
      'Assist Follow-Up: Vengeful Counterattack - Glacial Waltz Daze Increase',
    ],
  },
  // character/1441.json:2073
  {
    key: 'Manato',
    conds: { consumingHp_consecutiveStrikes: 1 },
    labels: [
      'Basic Attack: Blazing Wind - Misty Slash CRIT DMG',
      'Assist Follow-Up: Lone Shadow - Breaking Fang (consecutive slashes) CRIT DMG',
    ],
  },
  // character/1301.json:1779 and 1797
  {
    key: 'OrphieMagus',
    labels: [
      'Corrosive Flash, Crimson Vortex, Heat Charge and Fiery Eruption Fire RES ignore',
      'EX Special Attack: Heat Charge and Ultimate: Dance With Fire DMG Bonus',
    ],
  },
  // character/1351.json:1441
  {
    key: 'Pulchra',
    labels: ['Special Attack: Rending Claw - Nightmare Shadow DMG Bonus'],
  },
  // character/1251.json:271, 1156 and 1770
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
  // character/1621.json:1799 and 1823
  {
    key: 'Roxy',
    labels: [
      "EX Special Attack: Don't Catch a Chill Daze increase",
      'Giant Windstorm DMG Multiplier (of its original value)',
      'Giant Windstorm Daze increase',
    ],
  },
  // character/1461.json:1627 and 1646
  {
    key: 'Seed',
    squad: ['Soldier11'],
    labels: [
      'Basic Attack: Falling Petals - Slaughter and Downfall DMG Bonus',
      'Basic Attack: Falling Petals - Slaughter and Downfall Electric RES ignore',
      'Basic Attack: Falling Petals - Downfall CRIT DMG',
    ],
    wholeType: ['Ultimate DMG Bonus'],
  },
  // character/1271.json:1591
  {
    key: 'Seth',
    labels: [
      'Basic Attack: Lightning Strike - Electrified Electric Anomaly Buildup increase',
    ],
    wholeType: ['Defensive Assist Daze Increase'],
  },
  // character/1631.json:1733
  {
    key: 'Severian',
    labels: [
      "Final hit of Basic Attack: Azure Wind's Shadowhunt • Additional DMG Multiplier",
    ],
  },
  // character/1601.json:2805
  {
    key: 'Sunbringer',
    labels: [
      'Assist Follow-Up: Unfaltering Zeal and Unwavering Devotion Gash Buildup Rate',
      'Assist Follow-Up: Unfaltering Zeal and Unwavering Devotion DMG Bonus',
    ],
  },
  // character/1221.json:1749
  {
    key: 'Yanagi',
    labels: [
      'EX Special Attack: Gekka Ruten (thrust attack) Electric Anomaly Buildup increase',
    ],
  },
  // character/1431.json:2656 and 2682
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
  // character/1411.json:287
  {
    key: 'Yuzuha',
    labels: [
      // Under both skills
      'Basic Attack: Sugarburst Sparkles (including Max) Anomaly Buildup increase',
      'Basic Attack: Sugarburst Sparkles (including Max) Anomaly Buildup increase',
    ],
  },
  // character/1341.json:266 and 1663
  {
    key: 'Zhao',
    conds: { chargeTime: 5 },
    labels: [
      'Basic Attack: Final Verdict Flat DMG Bonus',
      'Basic Attack: Final Verdict CRIT DMG',
    ],
    wholeType: [
      'Chain Flat DMG Bonus',
      'Assist Follow Up Flat DMG Bonus',
      'Ultimate CRIT DMG',
      'Chain CRIT DMG',
    ],
  },
]

it.each(cases)(
  'names the hits that the bonuses of $key cover',
  async ({ key, labels, wholeType = [], ...setup }) => {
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
    const expected = [...labels, ...wholeType]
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

const fieldsOf = (doc: Document): Field[] =>
  doc.type === 'fields'
    ? doc.fields
    : doc.type === 'conditional'
      ? (doc.conditional.fields ?? [])
      : []

/**
 * The buff rows of a sheet that are titled with only their stat, although the
 * buff is given to some of the hits which that stat covers, and not to others.
 *
 * This finds buffs given to named hits. It can't tell the hits of a buff that
 * is limited in its value, or that is part of an Abloom's own multiplier.
 */
function misleadingRows(key: CharacterKey) {
  const entries = loadedSheetEntries(key)!
  const hits: Tag[] = []
  /** The name of the hit that each entry of a buff is for, if it is for one */
  const hitsByBuff = new Map<string, Tag['name'][]>()
  for (const { tag, value } of entries) {
    if (tag.qt === 'listing') {
      if (tag.q === 'formulas' && value.op === 'tag') hits.push(value.tag)
    } else if (tag.et !== 'display') {
      const buff = registeredBuffName({ tag, value: value as AnyNode })
      if (buff)
        hitsByBuff.set(buff, [...(hitsByBuff.get(buff) ?? []), tag.name])
    }
  }
  return Object.values(charSheets[key]!)
    .flatMap(({ documents }) => documents.flatMap(fieldsOf))
    .filter(isTagField)
    .filter(({ title }) => isTagTitleElement(title))
    .map(({ fieldRef }) => fieldRef as Tag)
    .filter((stat) => {
      const buffed = hitsByBuff.get(stat.name!)
      return (
        buffed?.every(Boolean) &&
        hits.some((hit) => coversHit(stat, hit) && !buffed.includes(hit.name))
      )
    })
    .map(({ name }) => name)
}

// A failing row needs a label from `char_<key>.json`, see `buffFieldFor`
it.each(allCharacterKeys)(
  'has no bonus for named hits titled with only its stat on the sheet of %s',
  async (key) => {
    await loadTeamSheets([key], [])
    expect(misleadingRows(key)).toEqual([])
  }
)
