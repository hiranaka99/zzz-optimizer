import { Pyrois } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import labels from '../../../localization/assets/locales/en/char_Pyrois.json'
import { charSheets } from '..'

it('shows separate localized Mirage and Sunflare controls with their Core Passive effects', () => {
  i18n.addResourceBundle('en', 'char_Pyrois', labels)
  const controls = charSheets.Pyrois.core!.documents.filter(
    (doc) => doc.type === 'conditional'
  ).map(({ conditional }) => conditional)
  const { buffs } = Pyrois
  for (const [name, label, effects] of [
    [
      'mirage',
      'Mirage',
      [
        [
          'Ultimate CRIT DMG against Stunned enemies',
          buffs.core_mirage_ult_crit_dmg_,
        ],
      ],
    ],
    [
      'sunflare',
      'Sunflare',
      [
        ['Energy Generation Rate', buffs.core_sunflare_enerRegen_],
        ['DMG Bonus', buffs.core_sunflare_common_dmg_],
      ],
    ],
  ] as const) {
    const control = controls.find(({ metadata }) => metadata.name === name)
    expect(control?.metadata).toMatchObject({ sheet: 'Pyrois', type: 'bool' })
    if (!control || typeof control.label === 'function') throw new Error(name)
    expect(render(control.label).container.textContent).toContain(label)
    for (const [title, buff] of effects) {
      const field = control.fields?.find(
        (field) => 'fieldRef' in field && field.fieldRef.name === buff.name
      )
      expect(field).toMatchObject({ fieldRef: buff.tag })
      expect(render(field?.title).container.textContent).toContain(title)
    }
  }
})
