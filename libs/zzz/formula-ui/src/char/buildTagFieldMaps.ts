import {
  type ConditionalDocument,
  type Field,
  isMultiTagField,
  isTagField,
  type TagField,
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

  function addCond(strKey: string, cond: ConditionalDocument['conditional']) {
    const existing = condMap.get(strKey)
    if (existing) {
      if (existing.metadata !== cond.metadata) {
        throw new Error(`Duplicate conditional ${strKey}`)
      }
      return
    }
    condMap.set(strKey, cond)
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
          addCond(
            `${doc.conditional.metadata.sheet}:${doc.conditional.metadata.name}`,
            doc.conditional
          )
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
      document.type === 'conditional' &&
        addCond(
          `${document.conditional.metadata.sheet}:${document.conditional.metadata.name}`,
          document.conditional
        )
    })
  })
  Object.values(bangbooUiSheets).forEach((sheet) =>
    Object.values(sheet).forEach(({ documents }) => {
      documents.forEach((document) => {
        document.type === 'conditional' &&
          addCond(
            `${document.conditional.metadata.sheet}:${document.conditional.metadata.name}`,
            document.conditional
          )
      })
    })
  )
  if (loadedDiscs['disc'])
    Object.values(loadedDiscs['disc']).forEach((sheets) =>
      Object.values(sheets).forEach(({ documents }) => {
        documents.forEach((document) => {
          document.type === 'conditional' &&
            addCond(
              `${document.conditional.metadata.sheet}:${document.conditional.metadata.name}`,
              document.conditional
            )
        })
      })
    )

  return {
    tagFieldMap: createTagMap<TagField>(tagValue),
    condMap,
  }
}
