import { describe, expect, it } from 'vitest'
import { formulaCatalog } from './meta/formulaCatalog'
import {
  isProductionFormulaListing,
  isProductionFormulaName,
} from './productionFormulaListing'

describe('productionFormulaListing', () => {
  it('allows generic inst formulas in production', () => {
    expect(isProductionFormulaName('anomalyBuildupInst')).toBe(true)
    expect(isProductionFormulaName('standardDmgInst')).toBe(true)
    expect(isProductionFormulaName('core_emberburst')).toBe(true)
  })

  it('rejects per-ability formula names in production', () => {
    expect(isProductionFormulaName('BasicAttackTurboVolt_0')).toBe(false)
  })

  it("exposes Robin's shields and Seismic Chorus, not other agents' shields", () => {
    const robin = formulaCatalog.Robin!
    for (const name of [
      'allVoices_shield',
      'songsInHarmony_shield',
      'seismicChorus_shield',
      'starglow_shield',
      'core_maxShield',
      'EXSpecialAttackSeismicChorus_0',
    ])
      expect(robin[name]?.exposeInProd, name).toBe(true)
    expect(robin.SpecialAttackSongsInHarmony_0?.exposeInProd).toBe(false)
    const otherShields = Object.entries(formulaCatalog)
      .filter(([sheet]) => sheet !== 'Robin')
      .flatMap(([, entries]) => Object.values(entries ?? {}))
      .filter((entry) => entry.dims.shield)
    expect(otherShields.length).toBeGreaterThan(0)
    for (const { sheet, name, exposeInProd } of otherShields)
      expect(exposeInProd, `${sheet}/${name}`).toBe(false)
  })

  it("exposes every Disorder hit of Kafka's sheet", () => {
    // Her Lightning Surges and Polarity Disorders, besides the standard Disorder
    const kafkaDisorderHits = Object.values(formulaCatalog.Kafka!).filter(
      ({ dims }) =>
        Object.values(dims).some((tag) => tag.damageType1 === 'disorder')
    )
    expect(kafkaDisorderHits.length).toBeGreaterThan(1)
    for (const { name, exposeInProd } of kafkaDisorderHits)
      expect(exposeInProd, name).toBe(true)
  })

  it("exposes Vivian's Plunge and Featherbloom, not her other per-ability hits", () => {
    // Their hit-only buffs (M4 CRIT, Potential Anomaly Buildup Rate) are
    // missing from `standardDmgInst` / `anomalyBuildupInst`
    const vivian = formulaCatalog.Vivian!
    for (const name of [
      'EXSpecialAttackFlutteringFrockPlunge_0',
      'BasicAttackFeatherbloom_0',
    ])
      expect(vivian[name]?.exposeInProd, name).toBe(true)
    // Twirl has no hit-only buff
    expect(vivian.EXSpecialAttackNoblewomanTwirl_0?.exposeInProd).toBe(false)
  })

  it('allows non-formula listing tags', () => {
    expect(isProductionFormulaListing({ qt: 'final', name: undefined })).toBe(
      true
    )
  })

  it('filters formula listing tags by production name allowlist', () => {
    expect(
      isProductionFormulaListing({
        qt: 'formula',
        name: 'anomalyBuildupInst',
      })
    ).toBe(true)
    expect(
      isProductionFormulaListing({
        qt: 'formula',
        name: 'BasicAttackTurboVolt_0',
      })
    ).toBe(false)
  })
})
