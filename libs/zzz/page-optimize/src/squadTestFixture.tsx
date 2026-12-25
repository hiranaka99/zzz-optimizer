import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacter,
  useTargetSetting,
  useTeam,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcProvider,
  ResolvedOptTargetProvider,
  useEquippedOptTargetValue,
  useSetConditionals,
  WengineSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { render, screen } from '@testing-library/react'
import { Suspense, useEffect, useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { TeammatesSection } from './Teammates'

// Content that suspended shows before its effects subscribe to the squad, and a
// click in between is saved but not shown yet. Effects run together, so the score
// waits for its own: once it shows, the page follows the squad.
function Score() {
  const score = useEquippedOptTargetValue()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && <output>{score}</output>
}

function Squad({ main }: { main: CharacterKey }) {
  const character = useCharacter(main)!
  const team = useTeam(main)!
  const wengine = useWengine(character.equippedWengine)
  const conditionals = useTargetSetting(main, 'conditionals')
  const set = useSetConditionals(main)
  const members = Object.fromEntries(
    team.teammates.map(({ characterKey }) => [characterKey, characterKey])
  )
  return (
    <CharacterContext.Provider value={character}>
      <TagContext.Provider value={{ src: main, dst: main, preset: 'preset0' }}>
        <CharCalcProvider
          character={character}
          team={team}
          wengineId={character.equippedWengine}
          discIds={character.equippedDiscs}
        >
          <ResolvedOptTargetProvider team={team}>
            <Score />
            <SrcDstDisplayContext.Provider
              value={{
                srcDisplay: members,
                dstDisplay: members,
                showSrcPicker: false,
                showDstPicker: false,
              }}
            >
              <ConditionalValuesContext.Provider value={conditionals}>
                <SetConditionalContext.Provider
                  value={(sheet, condKey, src, dst, condValue) =>
                    set([{ sheet, condKey, src, dst, condValue }])
                  }
                >
                  {wengine && <WengineSheetDisplay wengine={wengine} />}
                  <TeammatesSection />
                </SetConditionalContext.Provider>
              </ConditionalValuesContext.Provider>
            </SrcDstDisplayContext.Provider>
          </ResolvedOptTargetProvider>
        </CharCalcProvider>
      </TagContext.Provider>
    </CharacterContext.Provider>
  )
}

/** Opens a saved squad: its score, and the settings on each member's gear */
export function open(database: ZzzDatabase, main: CharacterKey) {
  return render(
    <ThemeProvider theme={theme}>
      <DatabaseContext.Provider
        value={{ database, databases: [database], setDatabase: () => {} }}
      >
        <MemoryRouter>
          <Suspense fallback={null}>
            <Squad main={main} />
          </Suspense>
        </MemoryRouter>
      </DatabaseContext.Provider>
    </ThemeProvider>
  )
}

export const score = () => Number(screen.getByRole('status').textContent)
