import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import {
  loadFormulaSheets,
  sheetLoader,
  teamSheetLoader,
} from '@genshin-optimizer/zzz/formula'
import type { CharUISheet } from './char/consts'

export let sheetRevision = 0
function onLoad() {
  sheetRevision++
}
const chars = sheetLoader<CharacterKey, CharUISheet>(
  (key) => import(`./char/sheets/${key}.tsx`),
  onLoad
)
const engines = sheetLoader<WengineKey, UISheetElement>(
  (key) => import(`./wengine/sheets/${key}.tsx`),
  onLoad
)
export const charSheets = chars.sheets
export const wengineUiSheets = engines.sheets

export const loadTeamSheets = teamSheetLoader(
  chars.request,
  engines.request,
  loadFormulaSheets
)

/** Suspend before exposing a calculator or documents for a partially loaded team. */
export function readTeamSheets(
  characterKeys: readonly CharacterKey[],
  wengineKeys: readonly WengineKey[]
) {
  const pending = loadTeamSheets(characterKeys, wengineKeys)
  if (pending) throw pending
}

/** The roster's stat rows use the main Agent's authored labels. The other
 * members and equipment contribute formulas but have no documents here. */
export function readRosterSheets(
  characterKeys: readonly CharacterKey[],
  wengineKeys: readonly WengineKey[]
) {
  const main = loadTeamSheets(characterKeys.slice(0, 1), [])
  const rest = loadFormulaSheets(characterKeys.slice(1), wengineKeys)
  if (main || rest) throw Promise.all([main, rest])
}
