import { SandboxStorage } from '@genshin-optimizer/common/database'
import {
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  allWengineKeys,
  type CharacterKey,
  type SpecialtyKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import {
  initialWengine,
  type TeamConditional,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { CharacterContext, DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { hasConditionals } from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render, screen } from '@testing-library/react'
import { useCallback, useMemo, useState } from 'react'
import { beforeAll, expect, it, vi } from 'vitest'
import { readAgentSetup } from '../agentCalculator'
import { bangbooUiSheets, loadTeamSheets } from '../teamSheets'
import { WengineSheetDisplay } from '../wengine'
import { TrialSheetProvider } from './TrialSheetProvider'
import { wengineChange } from './wengineChange'

// Joyau Dore's effect needs a Wind Agent.
const wearers: Record<SpecialtyKey, CharacterKey> = {
  attack: 'Billy',
  stun: 'Anby',
  anomaly: 'Velina',
  support: 'Nicole',
  defense: 'Ben',
  rupture: 'Yixuan',
  armorer: 'Sunbringer',
}

beforeAll(
  () => loadTeamSheets(Object.values(wearers), allWengineKeys) as Promise<void>
)

/** The sheet as a page shows it whose own controls change the squad */
function TrialSheet({
  database,
  wearer,
  wKey,
  onChange,
}: {
  database: ZzzDatabase
  wearer: CharacterKey
  wKey: WengineKey
  onChange: () => void
}) {
  const [updates, setUpdates] = useState<TeamConditional[]>([])
  const setup = useMemo(
    () => readAgentSetup(database, wearer)!,
    [database, wearer]
  )
  const wengine = initialWengine(wKey)
  const change = useMemo(
    () => wengineChange(setup, wearer, initialWengine(wKey), updates),
    [setup, wearer, wKey, updates]
  )
  const onConditionals = useCallback(
    (more: readonly TeamConditional[]) => {
      onChange()
      setUpdates((last) => [...last, ...more])
    },
    [onChange]
  )
  const names = { [wearer]: wearer }
  return (
    <ThemeProvider theme={theme}>
      <DatabaseContext.Provider
        value={{ database, databases: [database], setDatabase: () => {} }}
      >
        <CharacterContext.Provider value={database.chars.get(wearer)!}>
          <SrcDstDisplayContext.Provider
            value={{
              srcDisplay: names,
              dstDisplay: names,
              showSrcPicker: false,
              showDstPicker: false,
            }}
          >
            <SetConditionalContext.Provider
              value={(sheet, condKey, src, dst, value) =>
                database.teams.setConditionals(wearer, [
                  {
                    sheet,
                    condKey,
                    src,
                    dst,
                    condValue: value,
                  } as TeamConditional,
                ])
              }
            >
              <TrialSheetProvider
                setup={setup}
                change={change}
                onConditionals={onConditionals}
              >
                <WengineSheetDisplay wengine={wengine} />
              </TrialSheetProvider>
            </SetConditionalContext.Provider>
          </SrcDstDisplayContext.Provider>
        </CharacterContext.Provider>
      </DatabaseContext.Provider>
    </ThemeProvider>
  )
}

function changeEveryControl() {
  for (const slider of screen.queryAllByRole<HTMLInputElement>('slider'))
    fireEvent.change(slider, { target: { value: slider.max } })
  for (const button of screen.queryAllByRole('button', { pressed: false }))
    fireEvent.click(button)
  for (const list of screen.queryAllByRole('button', { expanded: false })) {
    fireEvent.click(list)
    fireEvent.click(screen.getAllByRole('menuitem').at(-1)!)
  }
  for (const input of screen.queryAllByRole('textbox')) {
    fireEvent.change(input, { target: { value: '50' } })
    fireEvent.blur(input)
  }
}

it("loads the sheet of the squad's Bangboo", async () => {
  const database = new ZzzDatabase(1, new SandboxStorage(), validation)
  database.chars.getOrCreate('Billy')
  database.teams.getOrCreate('Billy')
  database.teams.setBangboo('Billy', 'Snap')
  expect(bangbooUiSheets.Snap).toBeUndefined()
  render(
    <TrialSheet
      database={database}
      wearer="Billy"
      wKey="StarlightEngine"
      onChange={() => {}}
    />
  )
  await screen.findByRole('heading', { level: 3 })
  expect(bangbooUiSheets.Snap).toBeDefined()
})

it('keeps every setting of every W-Engine sheet away from the squad', async () => {
  const unused: WengineKey[] = []
  for (const key of allWengineKeys) {
    const wearer = wearers[getWengineStat(key).type]
    const database = new ZzzDatabase(1, new SandboxStorage(), validation)
    database.chars.getOrCreate(wearer)
    database.teams.getOrCreate(wearer)
    const before = JSON.stringify(database.storage.entries)
    const onChange = vi.fn()
    const view = render(
      <TrialSheet
        database={database}
        wearer={wearer}
        wKey={key}
        onChange={onChange}
      />
    )
    // Its texts load first.
    await screen.findByRole('heading', { level: 3 })
    changeEveryControl()
    expect(JSON.stringify(database.storage.entries), key).toBe(before)
    if (hasConditionals(key) && !onChange.mock.calls.length) unused.push(key)
    if (key === 'JoyauDore') {
      // Its share, after the stacks
      expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('50')
      expect(onChange).toHaveBeenCalledTimes(2)
    }
    view.unmount()
  }
  expect(unused).toEqual([])
}, 60000)
