import type {
  Document,
  TextDocument,
} from '@genshin-optimizer/game-opt/sheet-ui'

/** Skill ability header doc; `abilityKey` matches `mappedStats` / i18n ability id. */
export type SkillAbilityTextDocument = TextDocument & {
  abilityKey: string
  /** The ability only exists from Potential Lv. 1 */
  enhancedOnly?: boolean
}

export function skillAbilityTextDocument(
  doc: Omit<SkillAbilityTextDocument, 'type'>
): SkillAbilityTextDocument {
  return { type: 'text', ...doc }
}

export function isSkillAbilityTextDocument(
  doc: Document
): doc is SkillAbilityTextDocument {
  return (
    doc.type === 'text' &&
    'abilityKey' in doc &&
    typeof (doc as SkillAbilityTextDocument).abilityKey === 'string'
  )
}

/** Leaves out every document of the abilities that need Potential Lv. 1 */
export function withoutEnhancedAbilities(documents: Document[]): Document[] {
  let hidden = false
  return documents.filter((doc) => {
    if (isSkillAbilityTextDocument(doc)) hidden = !!doc.enhancedOnly
    return !hidden
  })
}
