import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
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
import { beforeAll } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_NangongYu_gen.json'
import english from '../../../localization/assets/locales/en/char_NangongYu.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'NangongYu'

export function setupNangongYuSheet(teammates: CharacterKey[] = []) {
  setupVelinaSheet([key, ...teammates])
  beforeAll(() => {
    i18n.addResourceBundle('en', 'char_NangongYu_gen', generated)
    i18n.addResourceBundle('en', 'char_NangongYu', english)
  })
}

/** Nangong Yu's sheet at level 60, against a Stunned enemy if `stunned` */
export function nangongYuSheet({
  core = 0,
  mindscape = 0,
  stunned = 0,
  teammates = [],
  conds = {},
  anomaly = {},
  update,
}: {
  core?: number
  mindscape?: number
  stunned?: number
  teammates?: CharacterKey[]
  conds?: Record<string, number>
  /** The Anomaly settings, e.g. `enemyAnomaly` */
  anomaly?: Record<string, number>
  update?: SetConditionalFunc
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
    conditionalEntries('enemy', key, null)('isStunned', stunned),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
    ...Object.entries(anomaly).map(([name, value]) =>
      conditionalEntries('anomaly', key, null)(name, value)
    ),
  ])
  return (
    <VelinaSheet main={key} calc={calc} update={update}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

/** Matches a label whose in-game terms are wrapped in <strong> */
export const label = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text &&
  [...el.children].every((child) => child.textContent !== text)
