import { formulaCatalog } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import AstraYao from '../../../dm-localization/assets/locales/en/char_AstraYao_gen.json'
import Norma from '../../../dm-localization/assets/locales/en/char_Norma_gen.json'
import Roxy from '../../../dm-localization/assets/locales/en/char_Roxy_gen.json'
import Severian from '../../../dm-localization/assets/locales/en/char_Severian_gen.json'
import Yanagi from '../../../dm-localization/assets/locales/en/char_Yanagi_gen.json'
import Yixuan from '../../../dm-localization/assets/locales/en/char_Yixuan_gen.json'
import { AbilityRowTitle } from './abilityFormulaLabels'

const locales = { AstraYao, Norma, Roxy, Severian, Yanagi, Yixuan }
beforeAll(() => {
  for (const [key, locale] of Object.entries(locales))
    i18n.addResourceBundle('en', `char_${key}_gen`, locale)
})

// In-game row names from 3.4 HakushinData c89ce79, character/<id>.json,
// Skill.Special. A row the game leaves unnamed shows the ability name.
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
