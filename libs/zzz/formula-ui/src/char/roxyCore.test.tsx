import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  ownBuff,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Roxy_gen.json'
import english from '../../../localization/assets/locales/en/char_Roxy.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { label } from './nangongYuTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const members = ['Roxy', 'Piper', 'Sunbringer'] as const
setupVelinaSheet([...members])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Roxy_gen', generated)
  i18n.addResourceBundle('en', 'char_Roxy', english)
})

/** Roxy's sheet at Core F and 100%+ CRIT Rate, with her buffs on `recipient` */
function roxySheet(recipient: CharacterKey, contaminated = 0, on = 1) {
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          ...initialCharacterData(member),
          level: 60,
          promotion: 5,
          core: 6,
        }),
        ...(member === 'Roxy' ? [ownBuff.initial.crit_.add(1)] : [])
      )
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
    conditionalEntries('Roxy', 'Roxy', null)('contamination', on),
    conditionalEntries(
      'anomaly',
      'Roxy',
      null
    )('contaminatedAttribute', contaminated),
  ])
  return render(
    <VelinaSheet main="Roxy" calc={calc}>
      <TagContext.Provider value={{ src: 'Roxy', dst: recipient }}>
        <CharMechanicsGroupedDisplay charKey="Roxy" />
      </TagContext.Provider>
    </VelinaSheet>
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
