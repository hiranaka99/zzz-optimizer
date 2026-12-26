import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { conditionalEntries, ownBuff, wengineTagMapNodeEntries } from '../..'
import { listedTargetValue } from './listedTargetValue'
import { squadCalculator } from './testSquad'

// 3.4 W1, dm-localization/assets/locales/en/wengine_JoyauDore_gen.json:8.
// 70 passive AP, 7% per stack, 60 squad AP at two stacks.
function joyauDore(key: CharacterKey, stacks = 2) {
  return [
    ...wengineTagMapNodeEntries({
      key: 'JoyauDore',
      level: 60,
      modification: 5,
      phase: 1,
    }),
    conditionalEntries('JoyauDore', key, null)('windExSpecialUsed', stacks),
  ]
}

const missed = (key: CharacterKey, missedShare: number) =>
  conditionalEntries('JoyauDore', key, null)('buildupMissed', missedShare)

// 3.4 stats/Data/Characters/Piper.json:15,28–34. 118 AP at Core F.
it('weights Assault, Disorder, Vortex and Aria’s Perfect Pitch by Piper’s coverage alone', () => {
  const hits = (missedShare?: number) => {
    const piper = Number(getCharacterMeta('Piper').id)
    const calc = squadCalculator(
      [
        {
          key: 'Velina',
          stats: joyauDore('Velina'),
          conds: { vortexContributor: piper },
        },
        { key: 'Piper' },
        { key: 'Aria', conds: { abloomContributor: piper } },
      ],
      missedShare === undefined ? [] : [missed('Piper', missedShare)]
    )
    return {
      wind: listedTargetValue(calc, 'Velina', 'anomalyDmgInst'),
      stored: [
        listedTargetValue(calc, 'Piper', 'anomalyDmgInst'),
        listedTargetValue(calc, 'Piper', 'disorderDmgInst_physical'),
        listedTargetValue(calc, 'Velina', 'vortexDmgInst_physical'),
        listedTargetValue(calc, 'Aria', 'perfectPitchAbloomDmg'),
      ],
    }
  }
  const full = hits(0)
  expect(hits()).toEqual(full)
  const half = hits(0.5)
  const none = hits(1)
  expect(none.wind).toBe(full.wind)
  full.stored.forEach((value, i) => {
    expect(value / none.stored[i]).toBeCloseTo(178 / 118, 8)
    expect(half.stored[i]).toBeCloseTo((value + none.stored[i]) / 2, 8)
  })
})

// 3.4 M1 entry store, see RemielleOrigin_Talent_01 in sheets/Remielle.ts.
it('applies one squad buff to ordinary Voidflares and keeps full AP for Special Voidflares', () => {
  const cast = (missedShare: number, secondStacks = 2) => {
    const calc = squadCalculator(
      [
        {
          key: 'Remielle',
          mindscape: 1,
          stats: joyauDore('Remielle', secondStacks),
          conds: { voidflareContributor: Number(getCharacterMeta('Piper').id) },
        },
        { key: 'Velina', stats: joyauDore('Velina') },
        { key: 'Piper' },
      ],
      [missed('Piper', missedShare), missed('Remielle', missedShare)]
    )
    return {
      ordinary: listedTargetValue(calc, 'Remielle', 'assist_luminize_dmg'),
      special: listedTargetValue(
        calc,
        'Remielle',
        'assist_specialLuminize_dmg'
      ),
    }
  }
  const full = cast(0)
  const none = cast(1)
  expect(full.ordinary / none.ordinary).toBeCloseTo(178 / 118, 8)
  expect(none.special).toBeGreaterThan(0)
  expect(none.special).toBe(full.special)
  expect(cast(0.5).ordinary).toBeCloseTo(cast(0.5, 0).ordinary, 8)
})

// 3.4 wengine_Timeweaver_gen.json:14. Piper has 118 + 197 = 315 AP.
// The second stack gets her to Timeweaver's 375 threshold at hit time.
it('keeps Timeweaver’s 25% Disorder bonus when all buildup predates the squad AP', () => {
  const damage = (stacks: number) => {
    const calc = squadCalculator(
      [
        { key: 'Velina', stats: joyauDore('Velina', stacks) },
        {
          key: 'Piper',
          stats: [
            ...wengineTagMapNodeEntries({
              key: 'Timeweaver',
              level: 60,
              modification: 5,
              phase: 1,
            }),
            ownBuff.initial.anomProf.add(197),
          ],
        },
      ],
      [missed('Piper', 1)]
    )
    return listedTargetValue(calc, 'Piper', 'disorderDmgInst_physical')
  }
  expect(damage(2) / damage(1)).toBeCloseTo(1.25, 8)
})

// 3.4 stats/Data/Characters/Velina.json:15,28–34 and char_Velina_gen.json:247–248.
// Core F gives 165 AP before the passive 70. Tea Party adds 10% to both hits.
it('keeps the wearer’s passive AP and stack bonuses independent of coverage', () => {
  const hits = (stacks: number, missedShare: number) => {
    const calc = squadCalculator(
      [{ key: 'Velina', stats: joyauDore('Velina', stacks) }, { key: 'Piper' }],
      [missed('Velina', missedShare), missed('Piper', 1)]
    )
    return {
      wind: listedTargetValue(calc, 'Velina', 'anomalyDmgInst'),
      vortex: listedTargetValue(calc, 'Velina', 'vortexDmgInst_physical'),
    }
  }
  for (const stacks of [0, 1]) expect(hits(stacks, 1)).toEqual(hits(stacks, 0))
  const base = hits(0, 0)
  const none = hits(2, 1)
  const full = hits(2, 0)
  expect(none.wind / base.wind).toBeCloseTo(1.24 / 1.1, 8)
  expect(full.wind / none.wind).toBeCloseTo(295 / 235, 8)
  expect(none.vortex / base.vortex).toBeCloseTo(1.24 / 1.1, 8)
  expect(full.vortex).toBe(none.vortex)
})
