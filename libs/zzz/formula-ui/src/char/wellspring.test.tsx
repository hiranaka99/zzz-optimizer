import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { conditionalEntries } from '@genshin-optimizer/zzz/formula'
import { beforeAll, expect, it } from 'vitest'
import { addSourceNames, openPanel } from '../formulaTestUtils'
import { loadTeamSheets } from '../teamSheets'

const settings = {
  Lucia: 'etherVeil',
  Yidhari: 'etherVeil',
  Zhao: 'etherVeilWellspring',
} as const satisfies Partial<Record<CharacterKey, string>>
type Source = keyof typeof settings

beforeAll(async () => {
  addSourceNames()
  await loadTeamSheets(['Yidhari', 'Lucia', 'Zhao'], [])
})

// ZZZ 3.4, HakushinData c89ce79, character/1451.json:1825, 1051.json:1232 and
// 1341.json:1625
it.each<{ on: Source[]; source: string }>([
  { on: ['Lucia'], source: 'Lucia · Core Passive: Lost Nocturne' },
  { on: ['Yidhari'], source: 'Yidhari · Ether Veil: Wellspring' },
  { on: ['Zhao'], source: 'Zhao · Core Passive: Ideal Colleague' },
  { on: ['Yidhari', 'Zhao'], source: 'Yidhari · Ether Veil: Wellspring' },
  {
    on: ['Lucia', 'Yidhari', 'Zhao'],
    source: 'Lucia · Core Passive: Lost Nocturne',
  },
])(
  "lists the Max HP once below Yidhari's Sheer Force with $on on",
  ({ on, source }) => {
    const { follow } = openPanel(
      'Yidhari',
      'BasicAttackCrushingStrike_0:sheerDmg',
      {
        squad: ['Lucia', 'Zhao'],
        team: on.map((key) =>
          conditionalEntries(key, key, null)(settings[key], 1)
        ),
      }
    )
    expect(follow(/^Sheer Force/, /^From HP/, /^Final HP/, /HP%/)).toEqual([
      `${source} Ether Veil: Wellspring is active 5%`,
    ])
  }
)
