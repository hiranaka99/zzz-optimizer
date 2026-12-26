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
import type { Tag } from '../../data/util'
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

/** The tag a formula is saved under, merged from its listing entry */
function listedTag(listing: Tag, formula: Tag): Tag {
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
  const rawFormulas = extractFormulaMetadata<Tag, Tag>(
    data,
    (tag: Tag, value, _result) => {
      if (
        // sheet-specific
        tag.sheet !== 'agg' &&
        tag.sheet !== 'disc' &&
        tag.sheet !== 'wengine' &&
        // formula listing
        tag.qt === 'listing' &&
        tag.q === 'formulas' &&
        // pattern from `registerFormula`
        value.op === 'tag' &&
        'name' in value.tag &&
        'q' in value.tag
      ) {
        const sheet = tag.sheet!
        const abilityName = value.tag['name']!
        // Numbered hits are already indexed with all dimensions in the catalog.
        if (/_(?:aftershock)?\d+$/.test(abilityName)) return undefined
        const q = value.tag['q']!
        const metaKey = provisionalFormulaMetaKey(abilityName, q)
        return {
          sheet,
          name: metaKey,
          tag: listedTag(tag, value.tag as Tag),
        }
      }
      return undefined
    }
  )
  const formulas = Object.fromEntries(
    Object.entries(rawFormulas).map(([sheet, sheetFormulas]) => [
      sheet,
      normalizeSheetFormulaKeys(sheetFormulas),
    ])
  )
  const buffs = extractFormulaMetadata<Tag, Tag>(
    data,
    (tag: Tag, value, result) => {
      if (
        // sheet-specific
        tag.sheet !== 'agg' &&
        tag.sheet !== 'disc' &&
        tag.sheet !== 'wengine' &&
        // formula listing
        tag.qt === 'listing' &&
        tag.q === 'buffs' &&
        // pattern from `registerBuffs`
        value.op === 'tag' &&
        'name' in value.tag &&
        'q' in value.tag &&
        // Ignore addOnce non-stacking mechanics
        value.tag['qt'] !== 'stackIn'
      ) {
        const sheet = tag.sheet!
        const name = value.tag['name']!
        const preExisting = result[sheet]?.[name]
        // Ignore double listings for damageType
        if (
          preExisting &&
          preExisting.tag.damageType1 !== undefined &&
          preExisting.tag.damageType1 === value.tag['damageType2'] &&
          preExisting.tag.damageType2 === value.tag['damageType1']
        ) {
          return undefined
        }
        // Ignore double listings for skillType
        if (
          preExisting &&
          preExisting.tag.skillType1 !== undefined &&
          preExisting.tag.skillType1 === value.tag['skillType2'] &&
          preExisting.tag.skillType2 === value.tag['skillType1']
        ) {
          return undefined
        }
        return { sheet, name, tag: { ...tag, ...value.tag } }
      }
      return undefined
    }
  )

  const catalogListings: CatalogListing[] = []
  for (const { tag, value } of data) {
    if (
      tag.sheet === 'agg' ||
      tag.sheet === 'disc' ||
      tag.sheet === 'wengine' ||
      tag.qt !== 'listing' ||
      tag.q !== 'formulas' ||
      value.op !== 'tag' ||
      !('q' in value.tag)
    )
      continue

    const inner = value.tag as Tag
    if (inner.name) {
      catalogListings.push({
        catalogSheet: tag.sheet!,
        name: inner.name,
        dim: inner.q!,
        tag: listedTag(tag, inner),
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
  const { sheets: _sheets, ...details } = catalog
  files[path.join(root, 'targetIndex.ts')] = `
// WARNING: Generated file, do not modify
import { expandTargetIndex } from '../targetIndex'

export const targetIndex = expandTargetIndex(${JSON.stringify(buildTargetIndex(catalog))})
`
  files[path.join(root, 'formulaCatalog.ts')] = `
// WARNING: Generated file, do not modify
import { expandCatalog } from '../compactCatalog'
import { targetIndex } from './targetIndex'

export const formulaCatalog = expandCatalog({ ...${JSON.stringify(details)}, sheets: targetIndex.sheets })
`
  await formatAndWriteFiles(files)

  return { success: true }
}
