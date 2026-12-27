import type { Tag } from '@genshin-optimizer/zzz/formula'
import { enemy, own, toTag } from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { tagFieldSubset } from './char/tagFieldMap'
import { TagLabel } from './components/TagLabel'
import { statKeyFromListingTag } from './listingStatLabels'
import { getTagLabel } from './tagLabel'

const critTarget = toTag({ sheet: 'stat', name: 'crit_', dim: 'final' })!
const aftershock: Tag = {
  ...own.dmg.dmg_mult_.tag,
  attribute: 'electric',
  damageType2: 'aftershock',
}
const fireBasic = { attribute: 'fire', damageType1: 'basic' } as const

it.each<[Tag, string, string?]>([
  [own.final.crit_.tag, 'CRIT Rate', 'crit_'],
  [critTarget, 'CRIT Rate', 'crit_'],
  [own.common.cappedCrit_.tag, 'CRIT Rate', 'crit_'],
  [own.final.direct_resIgn_.tag, 'Direct DMG RES Ignore'],
  [own.final.direct_defIgn_.tag, 'Direct DMG DEF Ignore'],
  [own.final.direct_resIgn_.wind.tag, 'Wind Direct DMG RES Ignore'],
  [own.final.direct_stun_.tag, 'Direct DMG Stun DMG Multiplier'],
  [{ ...own.final.dmg_.tag, attribute: 'fire' }, 'Fire DMG Bonus', 'fire_dmg_'],
  [
    { et: 'own', qt: 'formula', q: 'electric_def' },
    'Electric DEF',
    'electric_def',
  ],
  [
    { ...own.final.def.tag, attribute: 'electric' },
    'Final Electric DEF',
    'electric_def',
  ],
  [aftershock, 'Electric Aftershock DMG Bonus Multiplier', 'dmg_mult_'],
  [own.dmg.dmg_mult_.tag, 'DMG Bonus Multiplier'],
  [own.dmg.res_mult_.tag, 'RES Multiplier'],
  [own.dmg.direct_res_mult_.tag, 'RES Multiplier'],
  [own.dmg.direct_stunned_mult_.tag, 'Stun DMG Multiplier'],
  [own.dmg.direct_def_mult_.tag, 'DEF Multiplier'],
  [own.dmg.dmg_taken_mult_.tag, 'DMG Taken Multiplier'],
  [{ ...own.dmg.res_mult_.tag, ...fireBasic }, 'Fire Basic RES Multiplier'],
  [
    { ...own.dmg.dmg_taken_mult_.tag, ...fireBasic },
    'Fire Basic DMG Taken Multiplier',
  ],
  [{ et: 'own', qt: 'formula', q: 'standardDmgBase' }, 'Base DMG', 'base'],
  [enemy.common.stun_.tag, 'Stun DMG Multiplier'],
  [own.final.atk.tag, 'Final ATK', 'final_atk'],
  [own.char.lvl.tag, 'Character Level', 'char_lvl'],
  [own.wengine.lvl.tag, 'W-Engine Level', 'wengine_lvl'],
])('renders %j as %s', (tag, label, key) => {
  if (key) expect(getTagLabel(tag)).toBe(key)
  const { container } = render(<TagLabel tag={tag} />)
  expect(container.textContent?.trim()).toBe(label)
})

it('keeps the attribute icon when qualifying a multiplier', () => {
  const { container } = render(<TagLabel tag={aftershock} />)
  expect(container.querySelector('svg')).toBeTruthy()
})

it('maps W-Engine identity reads to display keys', () => {
  expect(getTagLabel(own.wengine.phase.tag)).toBe('phase')
  expect(getTagLabel(own.wengine.modification.tag)).toBe('modification')
})

it('keeps capped CRIT on CharBase but rejects it as a legacy target', () => {
  const capped = own.common.cappedCrit_.tag
  expect(statKeyFromListingTag(own.final.crit_.tag)).toBe('crit_')
  expect(statKeyFromListingTag(capped)).toBe('crit_')
  expect(tagFieldSubset(capped)[0]?.fieldRef).toMatchObject({
    q: 'cappedCrit_',
    qt: 'common',
  })
  expect(
    toTag({ sheet: 'stat', name: 'cappedCrit_', dim: 'common' })
  ).toBeUndefined()
})
