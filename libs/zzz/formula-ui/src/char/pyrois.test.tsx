import { isTagField } from '@genshin-optimizer/game-opt/sheet-ui'
import { anomalyMeta, Pyrois } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import english from '../../../localization/assets/locales/en/char_Pyrois.json'
import { TagTitle } from '../components/TagTitle'
import {
  fieldsFromDocument,
  kitDocumentsForMindscape,
} from '../teammate/teamBuffDocuments'
import { charSheets } from './sheets'

function pyroisKit(mindscape: number) {
  const docs = kitDocumentsForMindscape(charSheets.Pyrois, mindscape)
  const controls = docs.flatMap((doc) =>
    doc.type === 'conditional' ? [doc.conditional] : []
  )
  return {
    contamination: controls.filter(
      ({ metadata }) => metadata.name === 'contamination'
    ),
    controls: controls.map(({ metadata }) => metadata),
    fields: docs
      .flatMap(fieldsFromDocument)
      .filter(isTagField)
      .map(({ fieldRef }) => fieldRef),
  }
}

it('shows one localized Contamination control and the Core heavy hit bonus from M0', () => {
  i18n.addResourceBundle('en', 'char_Pyrois', english)
  const { contamination, fields } = pyroisKit(0)
  expect(contamination).toHaveLength(1)
  expect(pyroisKit(6).contamination).toHaveLength(1)
  const [{ metadata, label }] = contamination
  expect(metadata).toEqual(Pyrois.conditionals.contamination)
  const bonus = Pyrois.buffs.core_contamination_addlMult_.tag
  expect(fields).toContainEqual(bonus)
  const { container } = render(
    <>
      {typeof label !== 'function' && label}
      <TagTitle tag={bonus} />
    </>
  )
  expect(container.textContent).toContain('Enemy is affected by Contamination')
  expect(container.textContent).toContain('Unbound Swordstorm heavy hit')
})

it('unlocks Radiant Edge, shared Windswept and both M6 bonuses only at M6', () => {
  const locked = pyroisKit(5)
  const unlocked = pyroisKit(6)
  for (const metadata of [
    Pyrois.conditionals.radiantEdgeStacks,
    anomalyMeta.conditionals.windswept,
  ]) {
    expect(locked.controls).not.toContainEqual(metadata)
    expect(unlocked.controls).toContainEqual(metadata)
  }
  for (const fieldRef of [
    Pyrois.buffs.m6_contamination_addlMult_.tag,
    Pyrois.buffs.m6_radiantEdge_addlMult_.tag,
  ]) {
    expect(locked.fields).not.toContainEqual(fieldRef)
    expect(unlocked.fields).toContainEqual(fieldRef)
  }
})
