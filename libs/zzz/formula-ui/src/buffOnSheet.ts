import {
  type Conditional,
  isMultiTagField,
  isTagField,
  type UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  isBangbooKey,
  isDiscSetKey,
  isWengineKey,
} from '@genshin-optimizer/zzz/consts'
import type { Sheet } from '@genshin-optimizer/zzz/formula'
import { isMember } from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { isSkillAbilityTextDocument } from './char/sheetDocuments'
import { fieldsFromDocument } from './teammate/teamBuffDocuments'
import {
  bangbooUiSheets,
  charSheets,
  loadedDiscs,
  loadTeamSheets,
  wengineUiSheets,
} from './teamSheets'

export type BuffOnSheet = {
  /** The section it is in, e.g. `core` or `m4` for an Agent, `4` for a set,
   * `activeSkill` for a Bangboo */
  section: string
  /** The ability it is listed under in the section of a skill */
  abilityKey?: string
  title: ReactNode
  /** The setting that turns it on */
  conditional?: Conditional
}

function sectionsOf(sheet: Sheet): Record<string, UISheetElement> {
  if (isMember(sheet)) return charSheets[sheet] ?? {}
  if (isDiscSetKey(sheet)) return loadedDiscs['disc']?.[sheet] ?? {}
  if (isBangbooKey(sheet)) return bangbooUiSheets[sheet] ?? {}
  const engine = isWengineKey(sheet) && wengineUiSheets[sheet]
  return engine ? { phase: engine } : {}
}

/** Suspend for the sheet's documents: the roster only loads the main Agent's. */
function readDocuments(sheet: Sheet) {
  let pending: ReturnType<typeof loadTeamSheets>
  try {
    pending = loadTeamSheets(
      isMember(sheet) ? [sheet] : [],
      isWengineKey(sheet) ? [sheet] : [],
      isBangbooKey(sheet) ? [sheet] : []
    )
  } catch {
    return // They failed to load. A name is not worth breaking the page for.
  }
  if (pending) throw pending
}

/** Where a sheet shows a buff, if it does. */
export function readBuffOnSheet(
  sheet: Sheet,
  name: string
): BuffOnSheet | undefined {
  readDocuments(sheet)
  for (const [section, { documents }] of Object.entries(sectionsOf(sheet))) {
    let abilityKey: string | undefined
    for (const document of documents) {
      if (isSkillAbilityTextDocument(document)) abilityKey = document.abilityKey
      const field = fieldsFromDocument(document).find((field) =>
        (isTagField(field)
          ? [field.fieldRef]
          : isMultiTagField(field)
            ? field.fieldRefs.map(({ ref }) => ref)
            : []
        ).some((ref) => ref['sheet'] === sheet && ref['name'] === name)
      )
      if (!field) continue
      const conditional =
        document.type === 'conditional' ? document.conditional : undefined
      return { section, abilityKey, title: field.title, conditional }
    }
  }
  return undefined
}
