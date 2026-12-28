import * as path from 'node:path'
import { formatAndWriteFiles } from '@genshin-optimizer/common/pipeline'
import { objMap } from '@genshin-optimizer/common/util'
import {
  extractCondMetadata,
  extractFormulaMetadata,
} from '@genshin-optimizer/game-opt/formula'
import { workspaceRoot } from '@nx/devkit'
import { compactCatalog } from '../../compactCatalog'
import { data } from '../../data'
import type { Tag, TagMapNodeEntry } from '../../data/util'
import type { CatalogListing } from '../../formulaCatalogBuild'
import { buildFormulaCatalog } from '../../formulaCatalogBuild'
import {
  normalizeSheetFormulaKeys,
  provisionalFormulaMetaKey,
} from '../../formulaMeta'
import { STAT_SHEET } from '../../formulaRef'
import { sheetKeys } from '../../generators/sheetKeys'
import { stripCalcContextTag } from '../../hit'
import { buildTargetIndex } from '../../targetIndex'
import type { GenDescExecutorSchema } from './schema'

function readListing(
  tag: Tag,
  value: TagMapNodeEntry['value'],
  kind: 'formulas' | 'buffs'
): Tag | undefined {
  if (
    tag.sheet !== 'agg' &&
    tag.sheet !== 'disc' &&
    tag.sheet !== 'wengine' &&
    tag.qt === 'listing' &&
    tag.q === kind &&
    value.op === 'tag' &&
    'q' in value.tag
  )
    return value.tag
  return undefined
}

/** The tag a formula is saved under, merged from its listing entry */
function mergeFormulaTag(listing: Tag, formula: Tag): Tag {
  const tag = { ...listing, ...formula }
  // Every squad member lists this hit, each with their own attribute
  if (listing.et === 'squad') delete tag.attribute
  return tag
}

export default async function runExecutor(
  options: GenDescExecutorSchema
): Promise<{ success: boolean }> {
  const { outputPath } = options

  const conditionals = extractCondMetadata(data, ({ sheet, q }) => ({
    sheet: sheet!,
    name: q!,
  }))
  const rawFormulas = extractFormulaMetadata<Tag, Tag>(data, (tag, value) => {
    const inner = readListing(tag, value, 'formulas')
    if (!inner || !('name' in inner)) return undefined
    const abilityName = inner.name!
    // Numbered hits are already indexed with all dimensions in the catalog.
    if (/_(?:aftershock)?\d+$/.test(abilityName)) return undefined
    return {
      sheet: tag.sheet!,
      name: provisionalFormulaMetaKey(abilityName, inner.q!),
      tag: mergeFormulaTag(tag, inner),
    }
  })
  const formulas = Object.fromEntries(
    Object.entries(rawFormulas).map(([sheet, sheetFormulas]) => [
      sheet,
      normalizeSheetFormulaKeys(sheetFormulas),
    ])
  )
  const buffs = extractFormulaMetadata<Tag, Tag>(data, (tag, value, result) => {
    const inner = readListing(tag, value, 'buffs')
    // Ignore addOnce non-stacking mechanics.
    if (!inner || !('name' in inner) || inner.qt === 'stackIn') return undefined
    const sheet = tag.sheet!
    const name = inner.name!
    const previous = result[sheet]?.[name]?.tag
    // The same buff can be listed with either pair of types reversed.
    if (
      previous?.damageType1 !== undefined &&
      previous.damageType1 === inner.damageType2 &&
      previous.damageType2 === inner.damageType1
    )
      return undefined
    if (
      previous?.skillType1 !== undefined &&
      previous.skillType1 === inner.skillType2 &&
      previous.skillType2 === inner.skillType1
    )
      return undefined
    return { sheet, name, tag: { ...tag, ...inner } }
  })

  const catalogListings: CatalogListing[] = []
  for (const { tag, value } of data) {
    const inner = readListing(tag, value, 'formulas')
    if (!inner) continue
    if (inner.name) {
      catalogListings.push({
        catalogSheet: tag.sheet!,
        name: inner.name,
        dim: inner.q!,
        tag: stripCalcContextTag(mergeFormulaTag(tag, inner)),
      })
      continue
    }
    if (!inner.q || !inner.qt) continue
    catalogListings.push({
      catalogSheet: STAT_SHEET,
      name: inner.q,
      dim: inner.qt,
      tag: stripCalcContextTag(inner),
    })
  }
  const formulaCatalog = buildFormulaCatalog(catalogListings)

  const root = path.join(workspaceRoot, outputPath)
  const files: Record<string, string> = {}
  const metadata = Object.entries({ buffs, conditionals, formulas })
  for (const [type, keys] of Object.entries(sheetKeys)) {
    for (const key of keys) {
      files[path.join(root, type, `${key}.ts`)] = `
// WARNING: Generated file, do not modify
${metadata
  .map(
    ([name, sheets]) =>
      `export const ${name} = ${JSON.stringify(sheets[key] ?? {})} as const`
  )
  .join('\n')}
`
    }
  }
  // Saved teams can refer to unloaded sheets. Keep validation independent of
  // the lazy UI chunks and avoid repeating the two keys on every entry.
  const rules: unknown[] = []
  const ids = new Map<string, number>()
  const conditionalCatalog = objMap(conditionals, (sheet) =>
    objMap(sheet, ({ sheet: _sheet, name: _name, ...rule }) => {
      const key = JSON.stringify(rule)
      const id = ids.get(key)
      if (id !== undefined) return id
      ids.set(key, rules.length)
      return rules.push(rule) - 1
    })
  )
  files[path.join(root, 'conditionalCatalog.ts')] = `
// WARNING: Generated file, do not modify
export const conditionalRules = ${JSON.stringify(rules)} as const
export const conditionalCatalog = ${JSON.stringify(conditionalCatalog)} as const
`
  const catalog = compactCatalog(formulaCatalog)
  files[path.join(root, 'targetIndex.ts')] = `
// WARNING: Generated file, do not modify
import type { TargetIndex } from '../targetIndex'

export const targetIndex: TargetIndex = ${JSON.stringify(buildTargetIndex(catalog))}
`
  files[path.join(root, 'formulaCatalog.ts')] = `
// WARNING: Generated file, do not modify
import { expandCatalog } from '../compactCatalog'
import { targetIndex } from './targetIndex'

export const formulaCatalog = expandCatalog({ templates: ${JSON.stringify(catalog.templates)}, sheets: targetIndex.sheets })
`
  await formatAndWriteFiles(files)

  return { success: true }
}
