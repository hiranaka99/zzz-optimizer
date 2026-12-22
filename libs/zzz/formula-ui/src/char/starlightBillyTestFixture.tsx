import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import type { RenderResult } from '@testing-library/react'
import { beforeAll } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_StarlightBilly_gen.json'
import english from '../../../localization/assets/locales/en/char_StarlightBilly.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'StarlightBilly'

export function setupStarlightBillySheet(teammates: CharacterKey[] = []) {
  setupVelinaSheet([key, ...teammates])
  beforeAll(() => {
    i18n.addResourceBundle('en', 'char_StarlightBilly_gen', generated)
    i18n.addResourceBundle('en', 'char_StarlightBilly', english)
  })
}

/** Starlight - Billy's sheet at level 60 */
export function starlightBillySheet({
  core = 0,
  mindscape = 0,
  teammates = [],
  conds = {},
}: {
  core?: number
  mindscape?: number
  teammates?: CharacterKey[]
  conds?: Record<string, number>
} = {}) {
  const member = (key: CharacterKey, core = 0, mindscape = 0) =>
    withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core,
        mindscape,
      })
    )
  const calc = zzzCalculatorWithEntries([
    ...teamData([key, ...teammates]),
    ...member(key, core, mindscape),
    ...teammates.flatMap((teammate) => member(teammate)),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
  ])
  return (
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

/** The text of every row with this title */
export const rows = (view: RenderResult, title: string) =>
  view.queryAllByText(title).map((el) => el.closest('li')!.textContent)
