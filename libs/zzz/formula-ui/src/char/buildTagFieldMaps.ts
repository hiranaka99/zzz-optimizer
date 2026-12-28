import {
  type ConditionalDocument,
  type Field,
  isMultiTagField,
  isTagField,
  type TagField,
  type UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import {
  createTagMap,
  formulaCatalog,
  isFormulaSheet,
} from '@genshin-optimizer/zzz/formula'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import {
  bangbooUiSheets,
  charSheets,
  loadedDiscs,
  wengineUiSheets,
} from '../teamSheets'
import { charBaseUiSheet } from './CharBase'
import { windsweptBoostedLabel, windsweptLabel } from './windsweptBoostedLabels'

export function buildTagFieldMaps() {
  const tagValue: Array<{ tag: Tag; value: TagField }> = []
  const condMap = new Map<string, ConditionalDocument['conditional']>()

  function addFieldToTagMap(field: Field) {
    if (isTagField(field)) {
      tagValue.push({ tag: field.fieldRef, value: field })
      return
    }
    if (isMultiTagField(field)) {
      for (const { ref } of field.fieldRefs) {
        tagValue.push({
          tag: ref,
          value: {
            title: field.title,
            fieldRef: ref,
            subtitle: field.subtitle,
            icon: field.icon,
          },
        })
      }
    }
  }

  /** Whether Optimize lists what a field shows, so that it needs its title */
  function isTarget({ fieldRef: { sheet, name } }: TagField) {
    const targets = isFormulaSheet(sheet) && formulaCatalog[sheet]
    return !!targets && !!name && Object.hasOwn(targets, name)
  }

  function addCond(cond: ConditionalDocument['conditional']) {
    const { sheet, name } = cond.metadata
    const key = `${sheet}:${name}`
    const existing = condMap.get(key)
    if (existing) {
      if (existing.metadata !== cond.metadata) {
        throw new Error(`Duplicate conditional ${key}`)
      }
      return
    }
    condMap.set(key, cond)
  }

  function addSheetConditionals(sheet: Record<string, UISheetElement>) {
    for (const { documents } of Object.values(sheet))
      for (const document of documents)
        if (document.type === 'conditional') addCond(document.conditional)
  }

  Object.values(charSheets).forEach((sheet) =>
    Object.values(sheet).forEach((section) =>
      section.documents.forEach((doc) => {
        if (doc.type === 'fields') doc.fields.forEach(addFieldToTagMap)
        if (doc.type === 'conditional') {
          if (doc.conditional.metadata === anomalyMeta.conditionals.windswept)
            for (const field of doc.conditional.fields ?? [])
              if (isTagField(field) && field.fieldRef['sheet'] === 'Roxy')
                addFieldToTagMap(windsweptBoostedLabel(field.fieldRef))
          // Name the targets that a setting turns on. Its other buffs keep
          // their stat's label.
          for (const field of doc.conditional.fields ?? [])
            if (isTagField(field) && isTarget(field)) addFieldToTagMap(field)
          addCond(doc.conditional)
        }
      })
    )
  )
  addFieldToTagMap(windsweptLabel)
  charBaseUiSheet.forEach((field) => {
    tagValue.push({ tag: field.fieldRef, value: field })
  })

  Object.values(wengineUiSheets).forEach(({ documents }) => {
    documents.forEach((document) => {
      // Name the hits that a W-Engine adds. Its buffs keep their stat's label.
      if (document.type === 'fields')
        for (const field of document.fields)
          if (isTagField(field) && field.fieldRef['qt'] === 'formula')
            addFieldToTagMap(field)
      if (document.type === 'conditional') addCond(document.conditional)
    })
  })
  Object.values(bangbooUiSheets).forEach(addSheetConditionals)
  if (loadedDiscs['disc'])
    Object.values(loadedDiscs['disc']).forEach(addSheetConditionals)

  return {
    tagFieldMap: createTagMap<TagField>(tagValue),
    condMap,
  }
}
