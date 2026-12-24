import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { conditionalEntries } from '@genshin-optimizer/zzz/formula'
import { beforeAll, expect, it } from 'vitest'
import { addSourceNames, openPanel } from '../formulaTestUtils'
import { loadTeamSheets } from '../teamSheets'

const toggles = {
  Lucia: 'etherVeil',
  Yidhari: 'etherVeil',
  Zhao: 'etherVeilWellspring',
} as const satisfies Partial<Record<CharacterKey, string>>
type Source = keyof typeof toggles

beforeAll(async () => {
  addSourceNames()
  await loadTeamSheets(['Yidhari', 'Lucia', 'Zhao'], [])
})

/** The sources of the Max HP below Yidhari's Sheer Force */
const maxHpSources = (on: Source[], mindscape = 0) =>
  openPanel('Yidhari', 'BasicAttackCrushingStrike_0:sheerDmg', {
    mindscape,
    squad: ['Lucia', 'Zhao'],
    team: on.map((key) => conditionalEntries(key, key, null)(toggles[key], 1)),
  }).follow(/^Sheer Force/, /^From HP/, /^Final HP/, /HP%/)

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
    expect(maxHpSources(on)).toEqual([
      `${source} Ether Veil: Wellspring is active 5%`,
    ])
  }
)

// ZZZ 3.4, https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1051.json#L1949
it.each<Source>(['Lucia', 'Yidhari', 'Zhao'])(
  "names Yidhari's Mindscape 4 Max HP after any Wellspring with %s's on",
  (on) => {
    expect(maxHpSources([on], 4)).toContain(
      'Yidhari · Mindscape 4 Max HP while Yidhari is inside any Ether Veil: Wellspring 5%'
    )
  }
)
