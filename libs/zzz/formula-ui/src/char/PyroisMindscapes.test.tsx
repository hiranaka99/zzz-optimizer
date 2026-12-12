import { isTagField } from '@genshin-optimizer/game-opt/sheet-ui'
import { Pyrois } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import labels from '../../../localization/assets/locales/en/char_Pyrois.json'
// Initialize the tag registry before loading sheets that use TagTitle.
import './tagFieldMap'
import { charSheets } from './sheets'

const sheet = charSheets.Pyrois

beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Pyrois', labels)
})

it('labels Glorious Legion, M1 and the Perfect Block shield in their sections', () => {
  const core = sheet.core!.documents
  // The Additional Ability follows the Core Passive in the shared section.
  const ability = core.slice(
    core.map((doc) => doc.type).lastIndexOf('text') + 1
  )
  for (const [docs, tag, label] of [
    [ability, Pyrois.buffs.ability_crit_dmg_.tag, 'Glorious Legion CRIT DMG'],
    [sheet.m1!.documents, Pyrois.buffs.m1_crit_.tag, 'CRIT Rate'],
    [
      sheet.m4!.documents,
      Pyrois.formulas.m4_shield.tag,
      'Perfect Block shield',
    ],
  ] as const) {
    const field = docs
      .flatMap((doc) => (doc.type === 'fields' ? doc.fields : []))
      .filter(isTagField)
      .find((field) => field.fieldRef.name === tag.name)
    expect(field?.fieldRef).toEqual(tag)
    expect(render(field?.title).container.textContent).toContain(label)
  }
})

it('pairs the Sun’s Halo shield control with its Daze bonus at M4', () => {
  const control = sheet.m4!.documents.find(
    (doc) => doc.type === 'conditional'
  )?.conditional
  expect(control?.metadata).toEqual(Pyrois.conditionals.sunsHaloShield)
  const label = control?.label
  expect(
    render(typeof label === 'function' ? null : label).container.textContent
  ).toContain('Sun’s Halo shield is active')
  const daze = control?.fields?.find(isTagField)
  expect(daze?.fieldRef).toEqual(Pyrois.buffs.m4_dazeInc_.tag)
  expect(render(daze?.title).container.textContent).toContain('Daze')
})
