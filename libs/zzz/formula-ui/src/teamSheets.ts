import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import {
  loadFormulaSheets,
  sheetLoader,
  teamSheetLoader,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import type { CharUISheet } from './char/consts'
import { loadCharacterLabels } from './sheetLocales.mjs'

export let sheetRevision = 0
function onLoad() {
  sheetRevision++
}
const chars = sheetLoader<CharacterKey, CharUISheet>(async (key) => {
  const [sheet] = await Promise.all([
    import(`./char/sheets/${key}.tsx`),
    loadCharacterLabels(key),
  ])
  return sheet
}, onLoad)
const engines = sheetLoader<WengineKey, UISheetElement>(
  (key) => import(`./wengine/sheets/${key}.tsx`),
  onLoad
)
export const charSheets = chars.sheets
export const wengineUiSheets = engines.sheets

const loadSheets = teamSheetLoader(
  chars.request,
  engines.request,
  loadFormulaSheets
)

// Only full team views render Drive Disc conditions. Load their documents
// alongside the rest of the team and invalidate any roster-only label map.
const discs = sheetLoader(
  async () => ({
    default: (await import('./disc/sheets/index.js')).discUiSheets,
  }),
  onLoad
)
export const loadedDiscs = discs.sheets

export function loadTeamSheets(
  characterKeys: readonly CharacterKey[],
  wengineKeys: readonly WengineKey[]
) {
  const members = loadMembers(characterKeys, wengineKeys)
  const documents = discs.request('disc')
  return documents ? Promise.all([members, documents]) : members
}

function loadMembers(
  characterKeys: readonly CharacterKey[],
  wengineKeys: readonly WengineKey[]
) {
  const pending = loadSheets(characterKeys, wengineKeys)
  // Start the whole squad's text alongside the imports. Let useTranslation
  // suspend only consumers that actually need an outstanding response.
  if (pending)
    void i18n.loadNamespaces([
      ...characterKeys.map((key) => `char_${key}_gen`),
      ...wengineKeys.map((key) => `wengine_${key}_gen`),
    ])
  return pending
}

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
  const main = loadMembers(characterKeys.slice(0, 1), [])
  const rest = loadFormulaSheets(characterKeys.slice(1), wengineKeys)
  if (main || rest) throw Promise.all([main, rest])
}
