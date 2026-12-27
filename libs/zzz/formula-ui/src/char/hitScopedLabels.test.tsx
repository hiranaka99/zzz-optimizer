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
import { expect, it } from 'vitest'
import { isTagTitleElement } from '../components/TagTitle'
import type { Setup } from '../formulaTestUtils'
import { charSheets, loadTeamSheets } from '../teamSheets'
import { renderSheet, setupSheets } from './sheetTestUtils'

setupSheets()

// The sweep below detects generic titles on buffs for named hits. Rendering
// also checks that the right labels appear under their conditions, including
// rows with no named hit and labels that occur twice. Keep exact text for
// those exceptions and for bonuses covering an entire hit type.
// Line numbers refer to ZZZ 3.4 HakushinData c89ce79.
it.each<[CharacterKey, Omit<Setup, 'mindscape'>, string[], string[]?]>([
  // character/1401.json:1742
  ['Alice', {}, ['m4_basic_anomBuildup_']],
  // character/1011.json:1451
  [
    'Anby',
    { team: [conditionalEntries('enemy', 'Anby', null)('isStunned', 1)] },
    ['m2_stunned_basic_dmg_'],
  ],
  // character/1471.json:2296 and 2314
  [
    'Banyue',
    { conds: { tremor: 1 } },
    [
      'm1_exSpecial_sheer_dmg_',
      'm1_basic_sheer_dmg_',
      'm4_exSpecial_dmg_',
      'm4_basic_dmg_',
    ],
  ],
  // character/1171.json:1846
  ['Burnice', { squad: ['Caesar'] }, ['ability_fire_anomBuildup_']],
  // character/1611.json:2102 and 2140
  [
    'Claret',
    { conds: { perfectDodge: 1 } },
    ['core_basic_dmg_', 'm4_basic_dmg_'],
    ['Chain DMG Bonus', 'Ultimate DMG Bonus'],
  ],
  // character/1191.json:2308 and 2358
  [
    'Ellen',
    { potential: 1, conds: { feast_begins: 1 } },
    ['core_basic_crit_dmg_', 'core_dash_crit_dmg_', 'm6_dash_dmg_'],
    ['Chain CRIT DMG', 'Ultimate CRIT DMG'],
  ],
  // character/1181.json:1603 and 1615
  [
    'Grace',
    { conds: { chargeConsumed: 1, fullZap: 1 } },
    ['m6_special_mv_mult_', 'm6_exSpecial_mv_mult_'],
    [
      'Basic Attack: High-Pressure Spike and Dash Attack: Quick Inspection Energy Generation Rate',
    ],
  ],
  // character/1201.json:2010 and 2036
  [
    'Harumasa',
    { potential: 2, conds: { gleaming_edge: 6, electro_blitz: 1, focus: 1 } },
    ['core_dash_crit_', 'core_dash_crit_dmg_', 'm2_dash_dmg_'],
    ['Electric Dash Direct DMG RES Ignore'],
  ],
  // character/1291.json:1888, 1907, 1913 and 1937. The Additional Ability and
  // Mindscape 6 have the same label.
  [
    'Hugo',
    { squad: ['Ellen'], conds: { dark_abyss_reverb: 1 } },
    [
      'ability_exSpecial_dmg_',
      'm6_exSpecial_dmg_',
      'm1_exSpecial_crit_',
      'm1_exSpecial_crit_dmg_',
      'm2_exSpecial_defIgn_',
    ],
  ],
  // character/1261.json:2040 and 2164
  [
    'Jane',
    { potential: 6, conds: { gnawed: 1 } },
    ['potential_assault_crit_dmg_'],
    ['DEF ignore, except for Disorder DMG'],
  ],
  // character/1651.json:726, 1793 and 1823
  [
    'Kafka',
    { conds: { no_electric_anomaly: 1, m6_after_ult: 1 } },
    [
      'aria_anomBuildup_',
      'm1_lightningSurge_resIgn_',
      'm6_recitative_defIgn_',
      'm6_recitative_anomBuildup_',
    ],
  ],
  // character/1101.json:266
  [
    'Koleda',
    { potential: 1, conds: { furnaceFire: 1 } },
    ['basic_dmg_', 'basic_dazeInc_'],
  ],
  // character/1151.json:1772
  ['Lucy', { conds: { cheerOn: 1 } }, [], ["Guard boars' additional ATK"]],
  // character/1141.json:2147
  [
    'Lycaon',
    { potential: 1, conds: { durationLeft: 1 } },
    ['core_basic_dazeInc_', 'core_assistFollowUp_dazeInc_'],
  ],
  // character/1441.json:2073
  [
    'Manato',
    { conds: { consumingHp_consecutiveStrikes: 1 } },
    ['core_basic_crit_dmg_', 'core_assistFollowUp_crit_dmg_'],
  ],
  // character/1301.json:1779 and 1797
  ['OrphieMagus', {}, ['m1_fire_resIgn_', 'm4_common_dmg_']],
  // character/1351.json:1441
  ['Pulchra', {}, ['m6_special_dmg_']],
  // character/1251.json:271, 1156 and 1770
  [
    'Qingyi',
    { conds: { flash_connect_consumed: 25, subjugation: 20 } },
    [
      'flash_connect_dmg_',
      'flash_connect_dazeInc_',
      'chain_dmg_',
      'm6_crit_dmg_',
    ],
  ],
  // character/1621.json:1799 and 1823
  [
    'Roxy',
    {},
    ['m2_exSpecial_dazeInc_', 'm6_special_mv_mult_', 'm6_special_dazeInc_'],
  ],
  // character/1461.json:1627 and 1646
  [
    'Seed',
    { squad: ['Soldier11'] },
    [
      'ability_basic_dmg_',
      'ability_basic_electric_resIgn_',
      'm1_basic_crit_dmg_',
    ],
    ['Ultimate DMG Bonus'],
  ],
  // character/1271.json:1591
  [
    'Seth',
    {},
    ['m2_basic_electric_anomBuildup_'],
    ['Defensive Assist Daze Increase'],
  ],
  // character/1631.json:1733
  [
    'Severian',
    {},
    [],
    [
      "Final hit of Basic Attack: Azure Wind's Shadowhunt • Additional DMG Multiplier",
    ],
  ],
  // character/1601.json:2805
  [
    'Sunbringer',
    {},
    ['core_assistFollowUp_gashBuildup_', 'core_assistFollowUp_dmg_'],
  ],
  // character/1221.json:1749
  ['Yanagi', {}, ['m2_electric_anomBuildup_']],
  // character/1431.json:2656 and 2682
  [
    'YeShunguang',
    {},
    ['m2_exSpecial_defIgn_', 'm2_ult_defIgn_'],
    [
      'Enlightened Mind skills and Ultimates • Veil Vulnerability cap',
      'Enlightened Mind skills and Ultimates • Veil Vulnerability cap',
    ],
  ],
  // character/1411.json:287
  ['Yuzuha', {}, ['basic_anomBuildup_', 'basic_anomBuildup_']],
  // character/1341.json:266 and 1663
  [
    'Zhao',
    { conds: { chargeTime: 5 } },
    ['basic_flat_dmg', 'm4_basic_crit_dmg_'],
    [
      'Chain Flat DMG Bonus',
      'Assist Follow Up Flat DMG Bonus',
      'Ultimate CRIT DMG',
      'Chain CRIT DMG',
    ],
  ],
  // character/1641.json:278
  [
    'Phoenix',
    { conds: { basicAbloom: 1 } },
    [],
    ['Basic Attack Abloom DMG Multiplier'],
  ],
])(
  'shows the scoped bonus labels of %s',
  async (key, setup, buffs, exactLabels = []) => {
    await loadTeamSheets([key, ...(setup.squad ?? [])], [])
    const view = renderSheet(key, { ...setup, mindscape: 6 })
    const expected = [
      ...buffs.map((name) => {
        const label = i18n.t(name, { ns: `char_${key}` })
        expect(label).not.toBe(name)
        return label
      }),
      ...exactLabels,
    ]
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
