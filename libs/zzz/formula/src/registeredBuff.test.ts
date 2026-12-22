import type { AnyNode } from '@genshin-optimizer/pando/engine'
import { allCharacterKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { data } from './data'
import { loadFormulaSheets } from './data/runtime'
import { registeredBuffName } from './registeredBuff'

it('tells every listed buff from the others on its sheet', async () => {
  await loadFormulaSheets(allCharacterKeys, allWengineKeys)
  const buffs = data.filter(
    ({ tag }) =>
      tag.et === 'display' &&
      // Inputs of a non-stacking buff have no sheet, and never reach a stat.
      tag.sheet &&
      // These are copies, to read all equipment at once.
      tag.sheet !== 'wengine' &&
      tag.sheet !== 'disc'
  )
  expect(buffs.length).toBeGreaterThan(900)
  const mixedUp = buffs.flatMap(({ tag, value }) => {
    const name = registeredBuffName({ tag, value: value as AnyNode })
    return name === tag.name ? [] : [`${tag.sheet} ${tag.name}: ${name}`]
  })
  expect(mixedUp).toEqual([])
})

it('does not name what a sheet does not list', async () => {
  await loadFormulaSheets(['Anby'], ['SteamOven'])
  const names = data
    .filter(
      ({ tag }) =>
        (tag.sheet === 'Anby' || tag.sheet === 'SteamOven') && tag.qt === 'base'
    )
    .map(({ tag, value }) =>
      registeredBuffName({ tag, value: value as AnyNode })
    )
  expect(names.length).toBeGreaterThan(1)
  expect(names.every((name) => name === undefined)).toBe(true)
})
