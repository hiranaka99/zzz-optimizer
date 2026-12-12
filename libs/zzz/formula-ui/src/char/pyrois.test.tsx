import { isTagField } from '@genshin-optimizer/game-opt/sheet-ui'
import { anomalyMeta, Pyrois } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import english from '../../../localization/assets/locales/en/char_Pyrois.json'
import { TagTitle } from '../components/TagTitle'
import {
  fieldsFromDocument,
  kitDocumentsForMindscape,
} from '../teammate/teamBuffDocuments'
import { incompleteCharSheets } from './incompleteSheets'
import { charSheets } from './sheets'

beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Pyrois', english)
})

it('no longer flags Pyrois’s kit as incomplete', () => {
  expect(incompleteCharSheets.Pyrois).toBeUndefined()
  expect(english).not.toHaveProperty('incompleteSheet')
})

function pyroisKit(mindscape: number) {
  const docs = kitDocumentsForMindscape(charSheets.Pyrois, mindscape)
  const controls = docs.flatMap((doc) =>
    doc.type === 'conditional' ? [doc.conditional] : []
  )
  const fields = docs.flatMap(fieldsFromDocument).filter(isTagField)
  return {
    controls: (name: string) =>
      controls.filter((c) => c.metadata.name === name),
    field: (name: string) => fields.find((f) => f.fieldRef.name === name),
  }
}

it('shows one localized Contamination control and the Core heavy hit bonus from M0', () => {
  const kit = pyroisKit(0)
  const contamination = kit.controls('contamination')
  expect(contamination).toHaveLength(1)
  expect(pyroisKit(6).controls('contamination')).toHaveLength(1)
  const [{ metadata, label }] = contamination
  expect(metadata).toEqual(Pyrois.conditionals.contamination)
  const bonus = Pyrois.buffs.core_contamination_addlMult_.tag
  expect(kit.field(bonus.name)?.fieldRef).toEqual(bonus)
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
  for (const [metadata, text] of [
    [
      Pyrois.conditionals.radiantEdgeStacks,
      'Radiant Edge stacks before the hit (+1 from Contamination, +3 from Unbound Swordstorm)',
    ],
    [anomalyMeta.conditionals.windswept, 'Enemy is Windswept'],
  ] as const) {
    expect(locked.controls(metadata.name)).toHaveLength(0)
    const controls = unlocked.controls(metadata.name)
    expect(controls).toHaveLength(1)
    const [control] = controls
    expect(control.metadata).toEqual(metadata)
    const { label } = control
    expect(
      render(typeof label === 'function' ? null : label).container.textContent
    ).toContain(text)
  }
  for (const [fieldRef, title] of [
    [Pyrois.buffs.m6_contamination_addlMult_.tag, 'Contamination or Windswept'],
    [Pyrois.buffs.m6_radiantEdge_addlMult_.tag, 'Radiant Edge DMG Multiplier'],
  ] as const) {
    expect(locked.field(fieldRef.name)).toBeUndefined()
    const field = unlocked.field(fieldRef.name)
    expect(field?.fieldRef).toEqual(fieldRef)
    expect(render(field?.title).container.textContent).toContain(title)
  }
})
