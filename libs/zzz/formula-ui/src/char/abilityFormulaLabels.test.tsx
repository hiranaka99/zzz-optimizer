import type { Tag } from '@genshin-optimizer/zzz/formula'
import { formulaCatalog } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AbilityRowTitle } from './abilityFormulaLabels'

const anbyTurboVoltHit3 =
  formulaCatalog.Anby!.BasicAttackTurboVolt_3.dims.standardDmg

const s0AnbyAftershockUlt =
  formulaCatalog.Soldier0Anby!.UltimateVoidstrike_aftershock0.dims.standardDmg

function rowText(tag: Tag): string {
  const { container } = render(<AbilityRowTitle tag={tag} />)
  return container.textContent ?? ''
}

describe('AbilityRowTitle', () => {
  it('uses hit-specific param labels for multi-hit abilities', () => {
    const hitLabel = rowText(anbyTurboVoltHit3)
    const baseLabel = rowText({
      ...anbyTurboVoltHit3,
      name: 'BasicAttackTurboVolt',
    })
    expect(hitLabel).toBeTruthy()
    expect(baseLabel).toBe('BasicAttackTurboVolt')
    expect(hitLabel).not.toBe(baseLabel)
  })

  it('shows the parent ability name for aftershock suffix hits, not the raw meta name', () => {
    expect(rowText(s0AnbyAftershockUlt)).toBe('UltimateVoidstrike')
    expect(rowText(s0AnbyAftershockUlt)).not.toContain('_aftershock')
  })

  // 3.4 HakushinData c89ce79, character/<id>.json. A blank hit label
  // falls back to the ability name. Grace’s Cycle has a per-throw label.
  it.each([
    [
      'AstraYao',
      'BasicAttackInterlude',
      ['1st-Hit', '2nd-Hit', '3rd-Hit', '4th-Hit', '5th-Hit'],
    ],
    ['Corin', 'DodgeCounterNope', ['Dodge Counter: Nope!']],
    ['Grace', 'SpecialAttackObstructionRemovalCycle', ['Per throw']],
    [
      'Roxy',
      'EXSpecialAttackDontCatchAChill',
      ["EX Special Attack: Don't Catch a Chill", 'Whirlwind Per Second'],
    ],
    [
      'Yixuan',
      'EXSpecialAttackInkManifestation',
      [
        'EX Special Attack: Ink Manifestation',
        'Additional on Full Charge',
        'EX Special Attack: Celestial Cloud Blitz - Break Total',
        'EX Special Attack: Qingming Eruption - Break Total',
      ],
    ],
    [
      'Lycaon',
      'SpecialAttackTimeToHunt',
      ['Special Attack: Time to Hunt', 'Charged Attack'],
    ],
  ] as const)('labels the hits of %s %s', async (key, ability, labels) => {
    const locale = await import(
      `../../../dm-localization/assets/locales/en/char_${key}_gen.json`
    )
    i18n.addResourceBundle('en', `char_${key}_gen`, locale.default)
    const hits = Object.values(formulaCatalog[key]!).filter(({ name }) =>
      new RegExp(`^${ability}_\\d+$`).test(name)
    )
    expect(
      hits.map(({ dims }) => rowText(Object.values(dims)[0]).trim())
    ).toEqual(labels)
  })
})
