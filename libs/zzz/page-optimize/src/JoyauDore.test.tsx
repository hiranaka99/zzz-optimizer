import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacter,
  useTeam,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import {
  CharCalcProvider,
  ResolvedOptTargetProvider,
  useEquippedOptTargetValue,
  useSetFrameConditionals,
  WengineSheetDisplay,
} from '@genshin-optimizer/zzz/formula-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Suspense } from 'react'
import { expect, it } from 'vitest'
import { TeammatesSection } from './Teammates'

function Score() {
  return <output>{useEquippedOptTargetValue()}</output>
}

function Squad({ main }: { main: 'Roxy' | 'Velina' }) {
  const character = useCharacter(main)!
  const team = useTeam(main)!
  const wengine = useWengine(character.equippedWengine)
  const set = useSetFrameConditionals(main)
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
              <ConditionalValuesContext.Provider
                value={team.frames[0].conditionals}
              >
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

function open(database: ZzzDatabase, main: 'Roxy' | 'Velina') {
  return render(
    <ThemeProvider theme={theme}>
      <DatabaseContext.Provider
        value={{ database, databases: [database], setDatabase: () => {} }}
      >
        <Suspense fallback={null}>
          <Squad main={main} />
        </Suspense>
      </DatabaseContext.Provider>
    </ThemeProvider>
  )
}

const score = () => Number(screen.getByRole('status').textContent)
const share = (member: string) =>
  screen.getByLabelText<HTMLInputElement>(
    new RegExp(`Share of ${member}’s Anomaly buildup`)
  )
function changeShare(member: string, value: string) {
  const input = share(member)
  fireEvent.change(input, { target: { value } })
  fireEvent.blur(input)
}

// ZZZ 3.4 stats/Data/Characters/Roxy.json:15 and
// dm-localization/assets/locales/en/wengine_JoyauDore_gen.json:8.
it('saves Roxy’s Windswept coverage separately on Velina’s Joyau Dore card', async () => {
  const storage = new SandboxStorage()
  const database = new ZzzDatabase(1, storage, validation)
  const { chars, teams, wengines } = database
  for (const key of ['Roxy', 'Velina', 'Piper'] as const) chars.getOrCreate(key)
  teams.getOrCreate('Roxy')
  teams.setTeammate('Roxy', 'Velina', 0)
  teams.setTeammate('Roxy', 'Piper', 1)
  wengines.new({ ...initialWengine('JoyauDore'), location: 'Velina' })
  teams.setFrame0('Roxy', {
    ref: { sheet: 'Roxy', name: 'anomalyDmgInst', dim: 'anomalyDmg' },
  })
  teams.setFrameConditional(
    'Roxy',
    0,
    'JoyauDore',
    'windExSpecialUsed',
    'Velina',
    null,
    2
  )
  const view = open(database, 'Roxy')
  await screen.findByRole('status', {}, { timeout: 10000 })
  const full = score()
  expect(full).toBeGreaterThan(0)
  expect(share('Roxy').value).toBe('100')
  changeShare('Velina', '35')
  expect(score()).toBe(full)
  changeShare('Roxy', '0')
  expect(score() / full).toBeCloseTo(63 / 123, 8)
  view.unmount()
  open(new ZzzDatabase(1, storage, validation), 'Roxy')
  expect(share('Roxy').value).toBe('0')
  expect(share('Velina').value).toBe('35')
  expect(share('Piper').value).toBe('100')
  expect(score() / full).toBeCloseTo(63 / 123, 8)
}, 20000)

// 3.4 stats/Data/Characters/Velina.json:15,28–34 (165 AP at Core F),
// wengine_JoyauDore_gen.json:8 (+70 wearer, +60 squad). Remielle's EX
// takes Wind from the next member, Velina (formula/src/data/char/remielleFlux.ts).
it('keeps coverage but switches the stack control when Velina takes Joyau Dore from Remielle', async () => {
  const storage = new SandboxStorage()
  const database = new ZzzDatabase(1, storage, validation)
  const { chars, teams, wengines } = database
  chars.getOrCreate('Velina')
  chars.set('Velina', { promotion: 5, core: 6 })
  chars.getOrCreate('Remielle')
  teams.getOrCreate('Velina')
  teams.setTeammate('Velina', 'Remielle', 0)
  const id = wengines.new({
    ...initialWengine('JoyauDore'),
    location: 'Remielle',
  })
  teams.setFrame0('Velina', {
    ref: { sheet: 'Velina', name: 'anomalyDmgInst', dim: 'anomalyDmg' },
  })
  const view = open(database, 'Velina')
  await screen.findByRole('status', {}, { timeout: 10000 })
  const stacks = (value: string) =>
    fireEvent.change(screen.getByRole('slider'), { target: { value } })
  stacks('1')
  expect(screen.queryByLabelText(/Anomaly buildup with Joyau Dore/)).toBeNull()
  stacks('2')
  const full = score()
  changeShare('Velina', '0')
  expect(score() / full).toBeCloseTo(165 / 225, 8)

  act(() => wengines.set(id, { location: 'Velina' }))
  expect(screen.getByRole<HTMLInputElement>('slider').value).toBe('0')
  expect(screen.queryByLabelText(/Anomaly buildup with Joyau Dore/)).toBeNull()
  stacks('2')
  expect(share('Velina').value).toBe('0')
  expect(share('Remielle').value).toBe('100')
  const none = score()
  changeShare('Velina', '100')
  expect(score() / none).toBeCloseTo(295 / 235, 8)
  changeShare('Velina', '0')
  view.unmount()
  open(new ZzzDatabase(1, storage, validation), 'Velina')
  expect(share('Velina').value).toBe('0')
  expect(score()).toBe(none)
}, 20000)
