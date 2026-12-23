import { ColorText } from '@genshin-optimizer/common/ui'
import { evalIfFunc } from '@genshin-optimizer/common/util'
import type { Calculator as GameOptCalculator } from '@genshin-optimizer/game-opt/engine'
import { elementalData } from '@genshin-optimizer/zzz/consts'
import { Read, type Tag } from '@genshin-optimizer/zzz/formula'
import { isValidElement, type ReactNode, useMemo } from 'react'
import { isAbilityFormulaTag } from '../abilityTag'
import { AbilityRowTitle } from '../char/abilityFormulaLabels'
import { getCondMap, tagFieldSubset } from '../char/tagFieldMap'
import { getVariant } from '../char/util'
import { isLuminize, useDynamicAttribute } from '../hooks/useDynamicAttribute'
import { useZzzCalcContext } from '../hooks/useZzzCalcContext'
import { sheetRevision } from '../teamSheets'
import { TagLabel } from './TagLabel'

/** Whether a field's title is made from its tag, instead of written for it. */
export function isTagTitleElement(node: ReactNode): boolean {
  return isValidElement(node) && node.type === TagTitle
}

/** Hand-written sheet / CharBase title; skip titles that are themselves TagTitle. */
function authoredSheetTitle(tag: Tag): ReactNode | undefined {
  for (const field of tagFieldSubset(tag)) {
    // Both the untyped and selected Sharp labels match the same lookup.
    if (
      tag.name === 'sharpDmgInst' &&
      tag.damageType1 &&
      !field.fieldRef['damageType1']
    )
      continue
    const title = field.title
    if (title == null || isTagTitleElement(title)) continue
    return title
  }
  return undefined
}

function TagTitleContent({
  tag,
  showPercent,
  includeCond = false,
}: {
  tag: Tag
  showPercent?: boolean
  includeCond?: boolean
}) {
  const calc = useZzzCalcContext(includeCond && tag.qt === 'cond')
  const revision = sheetRevision
  const ability = isAbilityFormulaTag(tag)
  // Lazy sheet registration changes the authored title map.
  const ownedTitle = useMemo(
    () => (ability ? undefined : authoredSheetTitle(tag)),
    [ability, tag, revision]
  )
  if (ability) return <AbilityRowTitle tag={tag} />
  if (ownedTitle) return ownedTitle

  if (includeCond && tag.qt === 'cond' && tag.q && tag.sheet && calc) {
    const cond = getCondMap().get(`${tag.sheet}:${tag.q}`)
    if (cond)
      return evalIfFunc(
        cond.label,
        calc as GameOptCalculator,
        calc.compute(new Read(tag, 'max')).val
      )
  }

  return <TagLabel tag={tag} showPercent={showPercent} />
}

/** Unified tag → label for field rows, TagDisplay, and catalog titles. */
export function TagTitle({
  tag,
  showPercent,
  includeCond = false,
}: {
  tag: Tag
  showPercent?: boolean
  includeCond?: boolean
}) {
  const dynamic = useDynamicAttribute(tag)
  // The sheet title resolves and colors the stored hits. The catalog's
  // Lumiflux tag is only their saved identity, even outside a squad.
  if (isLuminize(tag)) return <TagTitleContent tag={tag} />
  // Match CharBase's generic damage title without changing the saved read.
  const generic = dynamic && tag.name === 'standardDmgInst'
  return (
    <ColorText color={dynamic ?? getVariant(tag)}>
      {dynamic && !generic && `${elementalData[dynamic]} · `}
      <TagTitleContent
        tag={generic ? { ...tag, et: 'own', attribute: dynamic } : tag}
        showPercent={showPercent}
        includeCond={includeCond}
      />
    </ColorText>
  )
}
