import {
  type Conditional,
  isMultiTagField,
  isTagField,
  type UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { isDiscSetKey, isWengineKey } from '@genshin-optimizer/zzz/consts'
import type { Sheet } from '@genshin-optimizer/zzz/formula'
import { isMember } from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { isSkillAbilityTextDocument } from './char/sheetDocuments'
import { fieldsFromDocument } from './teammate/teamBuffDocuments'
import { charSheets, loadedDiscs, wengineUiSheets } from './teamSheets'

export type BuffOnSheet = {
  /** The section it is in, e.g. `core` or `m4` for an Agent, `4` for a set */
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
  const engine = isWengineKey(sheet) && wengineUiSheets[sheet]
  return engine ? { phase: engine } : {}
}

/** Where a sheet shows a buff, if it does and its documents are loaded. */
export function buffOnSheet(
  sheet: Sheet,
  name: string
): BuffOnSheet | undefined {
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
