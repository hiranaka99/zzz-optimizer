import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacterContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcProvider,
  ResolvedOptTargetProvider,
  useEquippedOptTargetValue,
} from '@genshin-optimizer/zzz/formula-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Suspense } from 'react'
import { beforeAll, expect, it } from 'vitest'
import sunna from '../../../dm-localization/assets/locales/en/char_Sunna_gen.json'
import labels from '../../../localization/assets/locales/en/char_Sunna.json'
import optimize from '../../../localization/assets/locales/en/page_optimize.json'
import sheet from '../../../localization/assets/locales/en/sheet.json'
import { OptSelector } from './OptSelector'

beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Sunna', labels)
  i18n.addResourceBundle('en', 'char_Sunna_gen', sunna)
  i18n.addResourceBundle('en', 'page_optimize', optimize)
  i18n.addResourceBundle('en', 'sheet', sheet)
})

function Score() {
  return <output>{useEquippedOptTargetValue()}</output>
}

function Team() {
  const character = useCharacterContext()!
  const team = useTeam(character.key)!
  return (
    <CharCalcProvider
      character={character}
      team={team}
      discIds={character.equippedDiscs}
    >
      <ResolvedOptTargetProvider team={team}>
        <OptSelector />
        <Score />
      </ResolvedOptTargetProvider>
    </CharCalcProvider>
  )
}

// Lv1, Core 0, no gear. stats/Data/Characters/{Billy,Piper,Sunna}.json:5–8,
// formula/src/util.ts:93 and HakushinData c89ce79 character/1491.json:1569,1679,1703.
it.each([
  ['Billy', 'Sunna', 'Piper', 113 * 3.5 * 1.5],
  ['Piper', 'Sunna', 'Billy', 109 * 5.4 * 2.3 * 1.5],
  ['Sunna', 'Billy', 'Piper', 108 * 3.5 * 1.5324 * 1.5],
] as const)(
  'picks %s’s Cat’s Gaze and keeps its score through reordering and reload',
  async (key, first, second, expected) => {
    const storage = new SandboxStorage()
    const database = new ZzzDatabase(1, storage)
    const { chars, teams } = database
    for (const member of [key, first, second]) {
      chars.getOrCreate(member)
      chars.set(member, { level: 1, promotion: 0, core: 0 })
    }
    chars.set('Sunna', { mindscape: 6 })
    teams.getOrCreate(key)
    teams.set(key, { enemyDef: 0 })
    teams.setTeammate(key, first, 0)
    teams.setTeammate(key, second, 1)
    teams.setFrame0(key, { critMode: 'nonCrit' })
    teams.setFrameConditional(
      key,
      0,
      'Sunna',
      'focusedCreation',
      'Sunna',
      null,
      1
    )

    function open(database: ZzzDatabase) {
      const character = database.chars.get(key)!
      return render(
        <ThemeProvider theme={theme}>
          <DatabaseContext.Provider
            value={{ database, databases: [database], setDatabase: () => {} }}
          >
            <CharacterContext.Provider value={character}>
              <TagContext.Provider
                value={{ src: key, dst: key, preset: 'preset0' }}
              >
                <Suspense fallback={null}>
                  <Team />
                </Suspense>
              </TagContext.Provider>
            </CharacterContext.Provider>
          </DatabaseContext.Provider>
        </ThemeProvider>
      )
    }
    const view = open(database)
    fireEvent.click(
      await screen.findByRole(
        'button',
        { name: /Select an optimization target/ },
        { timeout: 10000 }
      )
    )
    const search = await screen.findByRole(
      'combobox',
      { expanded: true },
      { timeout: 10000 }
    )
    fireEvent.change(search, { target: { value: 'gaze' } })
    fireEvent.click(screen.getByRole('option', { name: /Cat’s Gaze/ }))
    function check() {
      expect(screen.getByRole('button', { name: /Cat’s Gaze/ })).toBeTruthy()
      expect(Number(screen.getByRole('status').textContent)).toBeCloseTo(
        expected
      )
    }
    check()
    act(() =>
      teams.set(key, {
        teammates: [key, second, first].map((characterKey) => ({
          characterKey,
        })),
      })
    )
    check()
    view.unmount()
    const saved = new ZzzDatabase(1, storage)
    expect(saved.teams.get(key)?.frames[0].ref).toEqual({
      sheet: key,
      name: 'catsGaze',
      dim: 'standardDmg',
    })
    open(saved)
    check()
  },
  20000
)
