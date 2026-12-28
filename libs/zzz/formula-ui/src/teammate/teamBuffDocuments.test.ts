import type { Document, Field } from '@genshin-optimizer/game-opt/sheet-ui'
import { describe, expect, it } from 'vitest'
import { mindscapeLevels } from '../char/consts'
import {
  filterDocumentsForTeamBuffs,
  isKitSheetSectionUnlocked,
  mergeConditionalDocumentsByKey,
  sharedTargetDocument,
} from './teamBuffDocuments'

const etherVeilMeta = {
  sheet: 'Lucia',
  name: 'etherVeil',
  type: 'bool' as const,
}

function condDoc(label: string, fields: Field[]): Document {
  return {
    type: 'conditional',
    conditional: { label, metadata: etherVeilMeta, fields },
  }
}

describe('isKitSheetSectionUnlocked', () => {
  it('always unlocks non-mindscape sections', () => {
    expect(isKitSheetSectionUnlocked('core', 0)).toBe(true)
    expect(isKitSheetSectionUnlocked('special', 0)).toBe(true)
  })

  it.each(Object.entries(mindscapeLevels))(
    'unlocks %s at Mindscape %i',
    (section, level) => {
      for (let current = 0; current <= 6; current++)
        expect(isKitSheetSectionUnlocked(section, current), `M${current}`).toBe(
          current >= level
        )
    }
  )
})

describe('mergeConditionalDocumentsByKey', () => {
  it('keeps the first label per listing and retains fields without a listing key', () => {
    const hp = { title: 'HP%', fieldRef: { sheet: 'Lucia', name: 'core_hp_' } }
    const sheer = {
      title: 'Sheer',
      fieldRef: { sheet: 'Lucia', name: 'm2_sheer_dmg_' },
    }
    const control = { title: 'Control', fieldValue: 'On' }
    const unlisted = { title: 'Unlisted', fieldRef: { sheet: 'Lucia' } }
    const merged = mergeConditionalDocumentsByKey([
      condDoc('Ether Veil', [hp, control]),
      condDoc('Ether Veil', [sheer, unlisted]),
      condDoc('Ether Veil', [{ ...hp, title: 'HP% again' }, unlisted]),
    ])
    expect(merged).toEqual([
      condDoc('Ether Veil', [hp, control, sheer, unlisted, unlisted]),
    ])
  })
})

describe('filterDocumentsForTeamBuffs', () => {
  it('drops self-only fields then merges duplicate conditionals', () => {
    const docs: Document[] = [
      condDoc('Ether Veil', [
        {
          title: 'HP%',
          fieldRef: { sheet: 'Lucia', name: 'core_hp_' },
        },
      ]),
      condDoc('Ether Veil', [
        {
          title: 'Harmony self',
          fieldRef: { sheet: 'Lucia', name: 'm2_harmony_dmg_' },
        },
      ]),
      condDoc('Ether Veil', [
        {
          title: 'M6 self',
          fieldRef: { sheet: 'Lucia', name: 'm6_atk_' },
        },
      ]),
    ]

    const filtered = filterDocumentsForTeamBuffs(
      docs,
      new Set(['Lucia:core_hp_']),
      new Set(['Lucia:etherVeil']),
      6
    )

    expect(filtered).toHaveLength(1)
    expect(filtered[0].type).toBe('conditional')
    if (filtered[0].type !== 'conditional') return
    expect(filtered[0].conditional.fields).toHaveLength(1)
    const field = filtered[0].conditional.fields?.[0]
    expect(field && 'fieldRef' in field ? field.fieldRef.name : undefined).toBe(
      'core_hp_'
    )
  })

  it('hides stats-dependent shared-target documents while the teammate is outside the roster', () => {
    const attribution = sharedTargetDocument({
      type: 'fields',
      fields: [],
    })
    const windbite = sharedTargetDocument(
      condDoc('Spend Windbite', [
        {
          title: 'Mult',
          fieldRef: { sheet: 'Velina', name: 'core_windbiteMult_' },
        },
      ]),
      { needsStats: true }
    )
    const inRoster = filterDocumentsForTeamBuffs(
      [attribution, windbite],
      new Set(),
      new Set(),
      0,
      true
    )
    expect(inRoster).toEqual([attribution, windbite])

    const outsideRoster = filterDocumentsForTeamBuffs(
      [attribution, windbite],
      new Set(),
      new Set(),
      0,
      false
    )
    expect(outsideRoster).toEqual([attribution])
  })
})
