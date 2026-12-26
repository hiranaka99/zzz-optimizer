import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { conditionalEntries, ownBuff } from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { label, rows, Sheet, setupSheets } from './sheetTestUtils'

const key = 'Roxy'
const squad: CharacterKey[] = ['Piper', 'Sunbringer']
setupSheets(key, ...squad)

/** Roxy's sheet at Core F and 100%+ CRIT Rate, with her buffs on `recipient` */
function roxySheet(recipient: CharacterKey, contaminated = 0, on = 1) {
  const setup = {
    squad,
    conds: { contamination: on },
    member: [ownBuff.initial.crit_.add(1)],
    team: [
      conditionalEntries(
        'anomaly',
        key,
        null
      )('contaminatedAttribute', contaminated),
    ],
  }
  return render(
    <Sheet agent={key} setup={setup}>
      <TagContext.Provider value={{ src: key, dst: recipient }}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </TagContext.Provider>
    </Sheet>
  )
}

const critDmg = 'CRIT DMG on Wind and Contaminated attribute hits'
const lacerationDmg = 'Laceration DMG on Wind and Contaminated attribute hits'

/** The values of both buffs on the sheet, by their titles */
function buffs(...args: Parameters<typeof roxySheet>) {
  const view = roxySheet(...args)
  const values = (title: string) => rows(view, title).map(({ value }) => value)
  const result = {
    critDmg: values(critDmg),
    lacerationDmg: values(lacerationDmg),
  }
  view.unmount()
  return result
}

it('says that the Contamination buffs cover Wind and the Contaminated attribute', () => {
  const setting = label(
    'Any squad member triggers Contamination or Cleanse (CRIT DMG, or Laceration DMG for Armorers, on Wind and Contaminated attribute hits)'
  )
  expect(roxySheet('Roxy', 0, 0).getAllByText(setting)).not.toEqual([])
})

it('titles each buff by the hits it covers', () => {
  const physical = 4
  const fire = 1
  const none = { critDmg: [], lacerationDmg: [] }
  expect(buffs('Roxy', 0, 0)).toEqual(none)
  expect(buffs('Roxy')).toEqual({ ...none, critDmg: [40] })
  // Piper is Physical, Sunbringer a Fire Armorer
  expect(buffs('Piper')).toEqual(none)
  expect(buffs('Piper', physical)).toEqual({ ...none, critDmg: [40] })
  expect(buffs('Sunbringer', physical)).toEqual(none)
  expect(buffs('Sunbringer', fire)).toEqual({ ...none, lacerationDmg: [20] })
})
