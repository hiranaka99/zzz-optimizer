import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  toTag,
  validateFormulaRef,
} from '@genshin-optimizer/zzz/formula/validation'
import { describe, expect, it } from 'vitest'
import { orderCatalogDimKeys } from './formulaCatalogBuild'
import {
  type FormulaRef,
  isGenericDmgInstName,
  listingJoinId,
  STAT_SHEET,
  sameFormula,
} from './formulaRef'
import { formulaCatalog } from './meta/formulaCatalog'

const numberedHitName = /_?(?:aftershock)?\d+$/

describe('FormulaRef catalog invariants', () => {
  it.each([
    ['Claret', 'electric'],
    ['Sunbringer', 'fire'],
  ] as const)(
    'lists only Sharp as generic direct damage for %s',
    (sheet, attribute) => {
      const entries = formulaCatalog[sheet]!
      expect(Object.keys(entries).filter(isGenericDmgInstName)).toEqual([
        'sharpDmgInst',
      ])
      const ref = { sheet, name: 'sharpDmgInst', dim: 'sharpDmg' }
      expect(toTag(ref)).toMatchObject({ q: 'sharpDmg', attribute })
      expect(toTag(ref)?.damageType1).toBeFalsy()
      expect(
        toTag({ ...ref, damageType1: 'basic', damageType2: 'aftershock' })
      ).toMatchObject({
        q: 'sharpDmg',
        attribute,
        damageType1: 'basic',
        damageType2: 'aftershock',
      })
      expect(
        toTag({ sheet, name: 'anomalyDmgInst', dim: 'anomalyDmg' })
      ).toMatchObject({ q: 'anomalyDmg', attribute })
    }
  )

  it('keeps dim keys in default-first order', () => {
    for (const sheetEntries of Object.values(formulaCatalog)) {
      for (const entry of Object.values(sheetEntries)) {
        expect(Object.keys(entry.dims), `${entry.sheet}/${entry.name}`).toEqual(
          orderCatalogDimKeys(Object.keys(entry.dims))
        )
      }
    }
  })

  it('restores every saved catalog target and resolves its listing tag', () => {
    for (const sheetEntries of Object.values(formulaCatalog)) {
      for (const entry of Object.values(sheetEntries)) {
        for (const dim of Object.keys(entry.dims)) {
          const target = { sheet: entry.sheet, name: entry.name, dim }
          const restored = validateFormulaRef(target)
          expect(restored).toEqual(target)
          const withOverlays = {
            ...target,
            damageType1: 'basic',
            damageType2: 'aftershock',
            attribute: 'fire',
          }
          expect(validateFormulaRef(withOverlays)).toEqual(
            validateFormulaRef(withOverlays, formulaCatalog)
          )
          const tag = toTag(restored)
          expect(tag).toBeDefined()
          expect(listingJoinId(tag!)).toBe(listingJoinId(entry.dims[dim]!))
        }
      }
    }
  })

  it('rejects misspelled and out-of-range numbered hits', () => {
    for (const suffix of ['00', '01', '-1', '1.0', '1\n', '99999999']) {
      expect(
        validateFormulaRef({
          sheet: 'Anby',
          name: `BasicAttackTurboVolt_${suffix}`,
          dim: 'standardDmg',
        })
      ).toBeUndefined()
    }
  })

  it('stamps skill on every numbered ability hit', () => {
    for (const [sheet, sheetEntries] of Object.entries(formulaCatalog)) {
      if (sheet === STAT_SHEET) continue
      for (const entry of Object.values(sheetEntries)) {
        if (!numberedHitName.test(entry.name)) continue
        const label = `${sheet}/${entry.name}`
        expect(entry.skill, label).toBeDefined()
        expect(entry.abilityKey, label).toBeDefined()
        for (const [dim, tag] of Object.entries(entry.dims)) {
          expect(tag.skillType1, `${label}:${dim}`).toMatch(/Skill$/)
        }
      }
    }
  })

  it('round-trips Yixuan sheer ability via FormulaRef', () => {
    const tag = toTag({
      sheet: 'Yixuan',
      name: 'BasicAttackCirrusStrike_0',
      dim: 'sheerDmg',
    })
    expect(tag?.q).toBe('sheerDmg')
    expect(tag?.name).toBe('BasicAttackCirrusStrike_0')
    expect(formulaCatalog.Yixuan!.BasicAttackCirrusStrike_0.skill).toBe('basic')
  })

  it('allows overlays on generic inst and not on ability-stamped entries', () => {
    const inst = formulaCatalog.Anby!.standardDmgInst
    expect(inst.overlays?.damageType1).toBe(true)
    expect(inst.overlays?.damageType2).toBe(true)
    expect(
      validateFormulaRef({
        sheet: 'Anby',
        name: 'standardDmgInst',
        dim: 'standardDmg',
        damageType1: 'basic',
        damageType2: 'aftershock',
      })
    ).toMatchObject({
      damageType1: 'basic',
      damageType2: 'aftershock',
    })

    const ability = formulaCatalog.Anby!.BasicAttackTurboVolt_0
    expect(ability.skill).toBe('basic')
    expect(ability.overlays).toBeUndefined()
    expect(
      validateFormulaRef({
        sheet: 'Anby',
        name: 'BasicAttackTurboVolt_0',
        dim: 'standardDmg',
        damageType1: 'basic',
        damageType2: 'aftershock',
      })
    ).toEqual({
      sheet: 'Anby',
      name: 'BasicAttackTurboVolt_0',
      dim: 'standardDmg',
    })
  })

  it('returns undefined for missing dim or unknown name', () => {
    expect(
      validateFormulaRef({
        sheet: 'Anby',
        name: 'BasicAttackTurboVolt_0',
        dim: 'sheerDmg',
      })
    ).toBeUndefined()
    expect(
      validateFormulaRef({
        sheet: 'Anby',
        name: 'NotARealFormula_0',
        dim: 'standardDmg',
      })
    ).toBeUndefined()
    expect(
      toTag({ sheet: STAT_SHEET, name: 'atk', dim: 'initial' })
    ).toBeUndefined()
    expect(
      validateFormulaRef({
        sheet: 'agg',
        name: 'atk',
        dim: 'final',
      })
    ).toBeUndefined()
    expect(validateFormulaRef(undefined)).toBeUndefined()
    expect(validateFormulaRef('Anby')).toBeUndefined()
  })

  it('no longer offers any Agent the combined Abloom hit', () => {
    for (const sheet of allCharacterKeys)
      expect(
        validateFormulaRef({ sheet, name: 'abloomDmgInst', dim: 'anomalyDmg' }),
        sheet
      ).toBeUndefined()
  })

  it('rejects inherited properties as saved target names or dimensions', () => {
    expect(
      validateFormulaRef({
        sheet: STAT_SHEET,
        name: 'constructor',
        dim: 'final',
      })
    ).toBeUndefined()
    expect(
      validateFormulaRef({ sheet: STAT_SHEET, name: 'atk', dim: 'toString' })
    ).toBeUndefined()
  })

  it('sameFormula ignores dim', () => {
    const standard: FormulaRef = {
      sheet: 'Anby',
      name: 'BasicAttackTurboVolt_0',
      dim: 'standardDmg',
    }
    const daze: FormulaRef = { ...standard, dim: 'dazeBuildup' }
    expect(
      sameFormula(
        { sheet: 'Anby', name: 'BasicAttackTurboVolt_0' },
        { sheet: 'Anby', name: 'BasicAttackTurboVolt_0' }
      )
    ).toBe(true)
    expect(sameFormula(standard, daze)).toBe(true)
    expect(
      sameFormula(
        { sheet: 'Anby', name: 'BasicAttackTurboVolt_0' },
        { sheet: 'Anby', name: 'BasicAttackTurboVolt_1' }
      )
    ).toBe(false)
  })
})
