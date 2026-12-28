import type { Field } from '@genshin-optimizer/game-opt/sheet-ui'
import type { SkillKey } from '@genshin-optimizer/zzz/consts'
import type { CatalogJoinedRow } from './catalogListing'
import { TagTitle } from './components/TagTitle'
import { dimLabel } from './dimLabels'

type AbilityFieldsBySkill = Partial<Record<SkillKey, Record<string, Field[]>>>

function catalogRowToField({ reads }: CatalogJoinedRow): Field | undefined {
  const first = reads.values().next().value
  if (!first) return undefined
  const title = <TagTitle tag={first.tag} />
  if (reads.size === 1) return { title, fieldRef: first.tag }
  return {
    title,
    fieldRefs: Array.from(reads, ([dim, { tag }]) => ({
      label: dimLabel(dim),
      ref: tag,
    })),
  }
}

export function abilityFieldsBySkillFromRows(
  rows: CatalogJoinedRow[]
): AbilityFieldsBySkill {
  const result: AbilityFieldsBySkill = {}
  for (const row of rows) {
    const { skill, abilityKey } = row.entry
    if (!skill || !abilityKey) continue
    const field = catalogRowToField(row)
    if (!field) continue
    result[skill] ??= {}
    result[skill][abilityKey] ??= []
    result[skill][abilityKey].push(field)
  }
  return result
}
