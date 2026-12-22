import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  DocumentDisplay,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacter,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import { Read } from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, render, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import labels from '../../../localization/assets/locales/en/char_Trigger.json'
import { addSourceNames, hitTag } from '../formulaTestUtils'
import {
  ResolvedOptTargetProvider,
  useEquippedOptTargetValue,
  useZzzCalcContext,
} from '../hooks'
import { useTeammateBuffDisplayData } from '../teammate'
import { loadTeamSheets } from '../teamSheets'
import { CharCalcMockCountProvider, CharCalcProvider } from './CharCalcProvider'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

// 3.4 char_Trigger_gen.json:198 (35% at Core F, also on a non-Stunned enemy)
// and :211 (M1, 20%), #511
const key = 'Trigger'

beforeAll(async () => {
  addSourceNames()
  i18n.addResourceBundle('en', 'char_Trigger', labels)
  await loadTeamSheets([key, 'Yanagi'], [])
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
})
afterAll(() => {
  vi.unstubAllGlobals()
})

/** The team page of `main` in the app: its own database and calculator */
function setup(main: CharacterKey, mindscape: number) {
  const database = new ZzzDatabase(1, new SandboxStorage(), validation)
  const { chars, teams } = database
  chars.getOrCreate(main)
  chars.getOrCreate(key)
  chars.set(key, { promotion: 5, core: 6, mindscape })
  teams.getOrCreate(main)
  if (main !== key) teams.setTeammate(main, key, 0)
  function Provider({ children }: { children: ReactNode }) {
    const character = useCharacter(main)!
    const team = useTeam(main)!
    return (
      <CharCalcProvider
        character={character}
        team={team}
        discIds={character.equippedDiscs}
      >
        <CharacterContext.Provider value={character}>
          <ResolvedOptTargetProvider team={team}>
            <SrcDstDisplayContext.Provider
              value={{ srcDisplay: { [key]: key }, dstDisplay: {} }}
            >
              <SetConditionalContext.Provider value={() => {}}>
                <ConditionalValuesContext.Provider
                  value={team.frames[0].conditionals}
                >
                  {children}
                </ConditionalValuesContext.Provider>
              </SetConditionalContext.Provider>
            </SrcDstDisplayContext.Provider>
          </ResolvedOptTargetProvider>
        </CharacterContext.Provider>
      </CharCalcProvider>
    )
  }
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider
          value={{ database, databases: [database], setDatabase: () => {} }}
        >
          <TagContext.Provider
            value={{ src: main, dst: main, preset: 'preset0' }}
          >
            <Provider>{children}</Provider>
          </TagContext.Provider>
        </DatabaseContext.Provider>
      </ThemeProvider>
    )
  }
  return {
    teams,
    wrapper,
    hit: (on: number) =>
      teams.setFrameConditional(main, 0, key, 'aftershock_hit', key, null, on),
  }
}

it.each([
  ['StanceJougen_0', 'standardDmg'],
  ['anomalyDmgInst', 'anomalyDmg'],
  ['disorderDmgInst_electric', 'anomalyDmg'],
])(
  'adds the debuff to the 100% of a non-Stunned enemy for a teammate’s %s',
  (name, dim) => {
    const main = 'Yanagi'
    const damage = (mindscape: number, on: number, enemySetting = 0) => {
      const { teams, wrapper, hit } = setup(main, mindscape)
      teams.setFrame0(main, { ref: { sheet: main, name, dim } })
      if (enemySetting)
        teams.setFrame0(main, {
          enemyStats: [{ tag: { q: 'unstun_' }, value: enemySetting }],
        })
      hit(on)
      const { result, unmount } = renderHook(useEquippedOptTargetValue, {
        wrapper,
      })
      const value = result.current!
      unmount()
      return value
    }
    const base = damage(1, 0)
    expect(base).toBeGreaterThan(0)
    expect(damage(0, 1) / base).toBeCloseTo(1.35, 6)
    expect(damage(1, 1) / base).toBeCloseTo(1.55, 6)
    // With 25% more from the enemy settings
    expect(damage(1, 1, 25) / base).toBeCloseTo(1.8, 6)
  }
)

it('adds the debuff to the 100% in the disc and W-Engine previews', () => {
  const damage = (condValue: number) => {
    const character = {
      ...initialCharacterData(key),
      promotion: 5 as const,
      core: 6,
      mindscape: 1,
    }
    const conditionals = [
      { sheet: key, src: key, dst: null, condKey: 'aftershock_hit', condValue },
    ] as const
    const { result } = renderHook(
      () =>
        useZzzCalcContext()!
          .withTag({ src: key, dst: key, preset: 'preset0' })
          .compute(
            new Read(
              hitTag(key, 'BasicAttackColdBoreShot_0:standardDmg'),
              undefined
            )
          ).val,
      {
        wrapper: ({ children }) => (
          <CharCalcMockCountProvider
            character={character}
            conditionals={conditionals}
          >
            {children}
          </CharCalcMockCountProvider>
        ),
      }
    )
    return result.current
  }
  expect(damage(0)).toBeGreaterThan(0)
  expect(damage(1) / damage(0)).toBeCloseTo(1.55, 6)
})

/** Trigger's documents as the page of a teammate shows them */
function TeammateCard() {
  const { kitDocuments } = useTeammateBuffDisplayData({
    teammateKey: key,
    mindscape: 1,
    sets: {},
    wengine: undefined,
  })
  return (
    <TagContext.Provider value={{ src: key, dst: 'Yanagi', preset: 'preset0' }}>
      {kitDocuments.map((document, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed teammate sheet order
        <DocumentDisplay key={index} document={document} />
      ))}
    </TagContext.Provider>
  )
}

it.each([
  [
    'her own sheet',
    key,
    <CharMechanicsGroupedDisplay key="sheet" charKey={key} />,
  ],
  ['the page of a teammate', 'Yanagi', <TeammateCard key="card" />],
] as const)(
  'shows both multipliers of the Core Passive and M1, for any damage type, on %s',
  (_name, main, node) => {
    const { wrapper, hit } = setup(main, 1)
    const view = render(node, { wrapper })
    act(() => hit(1))
    const rows = [...view.container.querySelectorAll('li')]
      .map((row) => row.textContent!.replace(/\s+/g, ' ').trim())
      .filter((row) => /stun/i.test(row))
    expect(rows).toEqual([
      'Stun DMG Multiplier35%',
      'Unstun DMG Multiplier35%',
      'Stun DMG Multiplier20%',
      'Unstun DMG Multiplier20%',
    ])
  }
)
