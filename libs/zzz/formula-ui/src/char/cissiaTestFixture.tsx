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
import type { RenderResult } from '@testing-library/react'
import { beforeAll } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Cissia_gen.json'
import english from '../../../localization/assets/locales/en/char_Cissia.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Cissia'

export function setupCissiaSheet(teammates: CharacterKey[] = []) {
  setupVelinaSheet([key, ...teammates])
  beforeAll(() => {
    i18n.addResourceBundle('en', 'char_Cissia_gen', generated)
    i18n.addResourceBundle('en', 'char_Cissia', english)
  })
}

/** Cissia's sheet at level 60 and Core F, which has 1.56 initial Energy Regen */
export function cissiaSheet({
  mindscape = 0,
  extraEnerRegen = 0,
  teammates = [],
  conds = {},
}: {
  mindscape?: number
  /** Added to the initial Energy Regen */
  extraEnerRegen?: number
  teammates?: CharacterKey[]
  conds?: Record<string, number>
} = {}) {
  const member = (key: CharacterKey, core = 0, mindscape = 0) =>
    charTagMapNodeEntries({
      ...initialCharacterData(key),
      level: 60,
      promotion: 5,
      core,
      mindscape,
    })
  const calc = zzzCalculatorWithEntries([
    ...teamData([key, ...teammates]),
    ...withMember(
      key,
      ...member(key, 6, mindscape),
      ownBuff.initial.enerRegen.add(extraEnerRegen)
    ),
    ...teammates.flatMap((teammate) =>
      withMember(teammate, ...member(teammate))
    ),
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

/** The last section heading above `el` */
export const section = (view: RenderResult, el: Element) =>
  [...view.container.querySelectorAll('h4')]
    .filter(
      (heading) =>
        heading.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
    )
    .at(-1)?.textContent

/**
 * The section and percentage of each row titled `title`. Skips the same words in
 * the skill text.
 */
export const rows = (view: RenderResult, title: string) =>
  view.queryAllByText(title).flatMap((el) => {
    const row = el.closest('li')
    if (!row) return []
    return {
      section: section(view, el),
      value: Number(row.textContent!.match(/[\d.]+(?=%)/)?.[0]),
    }
  })
