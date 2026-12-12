import { isTagField } from '@genshin-optimizer/game-opt/sheet-ui'
import { Pyrois } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import labels from '../../../localization/assets/locales/en/char_Pyrois.json'
import { TagTitle } from '../components/TagTitle'
import { fieldsFromDocument } from '../teammate/teamBuffDocuments'
import { charSheets } from './sheets'

it('shows the localized Totalize bonus under Pyrois’s Core Passive', () => {
  const bonus = Pyrois.buffs.core_totalize_addlMult_.tag
  const coreFields = charSheets.Pyrois.core?.documents
    .flatMap(fieldsFromDocument)
    .filter(isTagField)
    .map(({ fieldRef }) => fieldRef)
  expect(coreFields).toContainEqual(bonus)

  i18n.addResourceBundle('en', 'char_Pyrois', labels)
  const { container } = render(<TagTitle tag={bonus} />)
  expect(container.textContent).toContain('Totalize')
  expect(container.textContent).toContain('Eternal Imprisonment')
})
