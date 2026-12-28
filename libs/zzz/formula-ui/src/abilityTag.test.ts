import { formulaCatalog } from '@genshin-optimizer/zzz/formula'
import { describe, expect, it } from 'vitest'
import { parseAbilityFromTag } from './abilityTag'

describe('parseAbilityFromTag', () => {
  it('parses aftershock-only hits that use damageType2 on a standard name', () => {
    expect(
      parseAbilityFromTag(
        formulaCatalog.Trigger!.BasicAttackHarmonizingShot_0.dims.standardDmg
      )
    ).toEqual({
      skill: 'basic',
      abilityKey: 'BasicAttackHarmonizingShot',
      hitIndex: '0',
    })
  })

  it('parses sibling aftershock hits that use a distinct meta name', () => {
    expect(
      parseAbilityFromTag(
        formulaCatalog.Soldier0Anby!.UltimateVoidstrike_aftershock0.dims
          .standardDmg
      )
    ).toEqual({
      skill: 'chain',
      abilityKey: 'UltimateVoidstrike',
    })
  })

  it('leaves hits a sheet adds itself without an ability', () => {
    const tag = formulaCatalog.Evelyn!.m6_follow_up_dmg_.dims.standardDmg
    expect(tag.skillType1).toBe('chainSkill')
    expect(parseAbilityFromTag(tag)).toBeUndefined()
  })
})
