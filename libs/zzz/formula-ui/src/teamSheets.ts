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
