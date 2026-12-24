import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  conditionalEntries,
  own,
  ownBuff,
} from '@genshin-optimizer/zzz/formula'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  addSourceNames,
  calc,
  openPanel,
  type Setup,
} from '../formulaTestUtils'
import { loadTeamSheets } from '../teamSheets'

beforeAll(async () => {
  addSourceNames()
  await loadTeamSheets(['Billy', 'Zhao', 'Lucia', 'Yidhari', 'Aria'], [])
})

/** An agent's setting for an Ether Veil */
type Veil = [CharacterKey, string]
const turnOn = (veils: Veil[]) =>
  veils.map(([key, name]) => conditionalEntries(key, key, null)(name, 1))

describe('the damage tooltip names a bonus that any Ether Veil turns on', () => {
  // 3.4, https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1341.json#L1626
  it.each<{ name: string; veils: Veil[] }>([
    { name: 'Lucia’s Wellspring', veils: [['Lucia', 'etherVeil']] },
    { name: 'Zhao’s Wellspring', veils: [['Zhao', 'etherVeilWellspring']] },
    { name: 'the manual setting', veils: [['Zhao', 'inEtherVeil']] },
  ])(
    'for Zhao’s Additional Ability on a squad member with $name on',
    ({ veils }) => {
      const { sources } = openPanel('Billy', 'BasicAttackFullFirepower_0', {
        squad: ['Zhao', 'Lucia'],
        member: [ownBuff.initial.common_dmg_.add(0.01)],
        team: turnOn(veils),
      })
      expect(sources(/DMG Bonus/)).toContain(
        'Zhao · Additional Ability: Crystallization Squad DMG Bonus while Zhao is inside any Ether Veil 10%'
      )
    }
  )

  // 3.4, https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1451.json#L1875
  it.each<{ name: string; veils: Veil[] }>([
    { name: 'Yidhari’s Wellspring', veils: [['Yidhari', 'etherVeil']] },
    { name: 'Aria’s Delusion Reprise', veils: [['Aria', 'etherVeil']] },
    { name: 'the manual setting', veils: [['Lucia', 'otherEtherVeil']] },
  ])('for Lucia’s Mindscape 6 ATK with $name on', ({ veils }) => {
    const setup: Setup = {
      mindscape: 6,
      squad: ['Yidhari', 'Aria'],
      team: turnOn(veils),
    }
    const hp = calc('Lucia', setup).compute(own.initial.hp).val
    const { follow } = openPanel('Lucia', 'BasicAttackOrbitalCombo_0', {
      ...setup,
      member: [ownBuff.initial.hp.add(20_000 - hp)],
    })
    // 2% of an initial Max HP of 20,000
    expect(follow(/^Final ATK/, /flat ATK|Combat ATK/)).toContain(
      "Lucia · Mindscape 6 Lucia's ATK while inside any Ether Veil 400"
    )
  })
})
