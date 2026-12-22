import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Promeia_gen.json'
import english from '../../../localization/assets/locales/en/char_Promeia.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Promeia'
setupVelinaSheet([key, 'Piper', 'Ellen'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Promeia_gen', generated)
  i18n.addResourceBundle('en', 'char_Promeia', english)
})

/** Promeia's sheet with both Additional Ability settings on */
function sheet(mindscape: number, teammate: CharacterKey) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key, teammate]),
    ...([key, teammate] as const).flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          ...initialCharacterData(member),
          level: 60,
          promotion: 5,
          core: 6,
          mindscape: member === key ? mindscape : 0,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    ...['exSpecialUsed', 'presumptionOfGuilt'].map((name) =>
      conditionalEntries(key, key, null)(name, 1)
    ),
  ])
  return render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

const buildup = 'Ice Anomaly Buildup Rate'
const defIgn = 'Squad Abloom DEF ignore'
const m1DefIgn = 'Additional squad Abloom DEF ignore'
const resIgn = 'Attribute Anomaly and Disorder DMG All-Attribute RES ignore'
const ability = 'Additional Ability: Vessel of Ice'
const m1 = 'Innocent Idealism'
const m6 = 'To Be Continued'

// ZZZ 3.4 text, HakushinData c89ce79, character/1541.json#L1623 and #L1733.
it.each([
  { mindscape: 0, additional: [], res: [] },
  { mindscape: 1, additional: [{ section: m1, value: 20 }], res: [] },
  {
    mindscape: 6,
    additional: [{ section: m1, value: 20 }],
    res: [{ section: m6, value: 15 }],
  },
])(
  'lists each bonus in its section at M$mindscape',
  ({ mindscape, additional, res }) => {
    const view = sheet(mindscape, 'Piper')
    expect(rows(view, buildup)).toEqual([{ section: ability, value: 30 }])
    expect(rows(view, defIgn)).toEqual([{ section: ability, value: 40 }])
    expect(rows(view, m1DefIgn)).toEqual(additional)
    expect(rows(view, resIgn)).toEqual(res)
  }
)

it('lists only the Mindscape 6 bonus without another Anomaly or Support Agent', () => {
  const view = sheet(6, 'Ellen')
  for (const title of [buildup, defIgn, m1DefIgn])
    expect(rows(view, title)).toEqual([])
  expect(rows(view, resIgn)).toEqual([{ section: m6, value: 15 }])
})
