import { formulaCatalog } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import AstraYao from '../../../dm-localization/assets/locales/en/char_AstraYao_gen.json'
import Corin from '../../../dm-localization/assets/locales/en/char_Corin_gen.json'
import Norma from '../../../dm-localization/assets/locales/en/char_Norma_gen.json'
import Piper from '../../../dm-localization/assets/locales/en/char_Piper_gen.json'
import Roxy from '../../../dm-localization/assets/locales/en/char_Roxy_gen.json'
import Severian from '../../../dm-localization/assets/locales/en/char_Severian_gen.json'
import Soukaku from '../../../dm-localization/assets/locales/en/char_Soukaku_gen.json'
import Trigger from '../../../dm-localization/assets/locales/en/char_Trigger_gen.json'
import Yanagi from '../../../dm-localization/assets/locales/en/char_Yanagi_gen.json'
import YeShunguang from '../../../dm-localization/assets/locales/en/char_YeShunguang_gen.json'
import Yixuan from '../../../dm-localization/assets/locales/en/char_Yixuan_gen.json'
import { AbilityRowTitle } from './abilityFormulaLabels'

const locales = {
  AstraYao,
  Corin,
  Norma,
  Piper,
  Roxy,
  Severian,
  Soukaku,
  Trigger,
  Yanagi,
  YeShunguang,
  Yixuan,
}
beforeAll(() => {
  for (const [key, locale] of Object.entries(locales))
    i18n.addResourceBundle('en', `char_${key}_gen`, locale)
})

// In-game row names from 3.4 HakushinData c89ce79, character/<id>.json. A row the game leaves unnamed shows the ability name.
it.each<[keyof typeof locales, string, string[]]>([
  ['AstraYao', 'SpecialAttackWindchimesOaths', ['Minimum']],
  [
    'Norma',
    'EXSpecialAttackEnNahBarrage',
    [
      'Shot',
      'Armor-Piercing Warhead',
      'High-Explosive Warhead',
      'Extended Shot Per Sec',
      'Extended Shot Armor-Piercing Warhead Per Sec',
      'Extended Shot High-Explosive Warhead Per Sec',
    ],
  ],
  [
    'Roxy',
    'EXSpecialAttackDontCatchAChill',
    ["EX Special Attack: Don't Catch a Chill", 'Whirlwind Per Second'],
  ],
  [
    'Severian',
    'EXSpecialAttackSwiftwindRupture',
    ['Combo Skill', 'Wind Blade Max'],
  ],
  ['Yanagi', 'EXSpecialAttackGekkaRuten', ['Thrust Attack', 'Downward Attack']],
  [
    'Yixuan',
    'EXSpecialAttackInkManifestation',
    [
      'EX Special Attack: Ink Manifestation',
      'Additional on Full Charge',
      'EX Special Attack: Celestial Cloud Blitz - Break Total',
      'EX Special Attack: Qingming Eruption - Break Total',
    ],
  ],
  ['Piper', 'EXSpecialAttackEngineSpin', ['Every Spin']],
  [
    'Soukaku',
    'EXSpecialAttackFanningMosquitoes',
    ['Consecutive Attack', 'Wind Current'],
  ],
  [
    'Soukaku',
    'AssistFollowUpSweepingStrike',
    ['Assist Follow-Up: Sweeping Strike'],
  ],
  ['Trigger', 'BasicAttackHarmonizingShot', ['Continuous Fire']],
  [
    'Trigger',
    'BasicAttackHarmonizingShotTartarus',
    ['Continuous Fire', 'Finishing Move'],
  ],
  [
    'YeShunguang',
    'EXSpecialAttackEnlightenedMindSoaringLight',
    ['1 Qingming Sword Force Consumed', '6 Qingming Sword Force Consumed'],
  ],
  [
    'YeShunguang',
    'BasicAttackCloudstreamSwordWill',
    ['Individual Blade Energy'],
  ],
  [
    'Corin',
    'DefensiveAssistPPleaseAllowMe',
    ['Light Defensive', 'Heavy Defensive', 'Chain Defensive'],
  ],
])('shows the in-game row names of %s %s', (charKey, ability, labels) => {
  const catalog = formulaCatalog[charKey]!
  const hits = Object.keys(catalog).filter((name) =>
    new RegExp(`^${ability}_\\d+$`).test(name)
  )
  expect(
    hits.map((name) => {
      const [tag] = Object.values(catalog[name].dims)
      const { container } = render(<AbilityRowTitle tag={tag} />)
      return container.textContent?.trim()
    })
  ).toEqual(labels)
})
