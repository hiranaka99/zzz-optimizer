import { SandboxStorage } from '@genshin-optimizer/common/database'
import { valueString } from '@genshin-optimizer/common/util'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  type SetConditionalFunc,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  allAttributeKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type ICachedCharacter,
  initialCharacterData,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  type FormulaRef,
  isMember,
  isSheet,
  validateFormulaRef,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import anbyGenerated from '../../../dm-localization/assets/locales/en/char_Anby_gen.json'
import ariaGenerated from '../../../dm-localization/assets/locales/en/char_Aria_gen.json'
import claretGenerated from '../../../dm-localization/assets/locales/en/char_Claret_gen.json'
import graceGenerated from '../../../dm-localization/assets/locales/en/char_Grace_gen.json'
import remielleGenerated from '../../../dm-localization/assets/locales/en/char_Remielle_gen.json'
import sigridGenerated from '../../../dm-localization/assets/locales/en/char_Sigrid_gen.json'
import sunbringerGenerated from '../../../dm-localization/assets/locales/en/char_Sunbringer_gen.json'
import anby from '../../../localization/assets/locales/en/char_Anby.json'
import aria from '../../../localization/assets/locales/en/char_Aria.json'
import claret from '../../../localization/assets/locales/en/char_Claret.json'
import grace from '../../../localization/assets/locales/en/char_Grace.json'
import remielle from '../../../localization/assets/locales/en/char_Remielle.json'
import sigrid from '../../../localization/assets/locales/en/char_Sigrid.json'
import sunbringer from '../../../localization/assets/locales/en/char_Sunbringer.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { ResolvedOptTargetProvider, useEquippedOptTargetValue } from '../hooks'
import { OptTargetSelectedLabel } from '../optTargetDisplay'
import { loadTeamSheets } from '../teamSheets'
import { CharCalcProvider } from './CharCalcProvider'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

const agents = [
  ['Aria', aria, ariaGenerated],
  ['Claret', claret, claretGenerated],
  ['Grace', grace, graceGenerated],
  ['Remielle', remielle, remielleGenerated],
  ['Anby', anby, anbyGenerated],
  ['Sigrid', sigrid, sigridGenerated],
  ['Sunbringer', sunbringer, sunbringerGenerated],
] as const

beforeAll(async () => {
  await loadTeamSheets(
    agents.map(([agent]) => agent),
    []
  )
  for (const [agent, labels, generated] of agents) {
    i18n.addResourceBundle('en', `char_${agent}`, labels)
    i18n.addResourceBundle('en', `char_${agent}_gen`, generated)
  }
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  // Show zero values so formula thresholds cannot hide locked rows for us.
  vi.stubEnv('NODE_ENV', 'development')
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
  vi.unstubAllEnvs()
})

function EquippedTarget({ target }: { target: FormulaRef }) {
  const value = useEquippedOptTargetValue()
  return (
    <div>
      <OptTargetSelectedLabel formulaRef={target} />
      <output aria-label="Equipped target">{value}</output>
    </div>
  )
}

function renderSheet(
  key: CharacterKey,
  initialMindscape: number,
  saved: string[] = [],
  target?: FormulaRef
) {
  const database = new ZzzDatabase(1, new SandboxStorage())
  database.teams.getOrCreate(key)
  if (target) database.teams.setTargetHit(key, target)
  for (const condKey of saved)
    database.teams.setConditional(key, key, condKey, key, null, 1)

  const onChange = vi.fn<SetConditionalFunc>()
  function Sheet({
    agent,
    mindscape,
    core,
  }: {
    agent: CharacterKey
    mindscape: number
    core: number
  }) {
    const setConditional: SetConditionalFunc = (
      sheet,
      condKey,
      src,
      dst,
      value
    ) => {
      onChange(sheet, condKey, src, dst, value)
      if (isSheet(sheet) && isMember(src) && (dst === null || isMember(dst)))
        database.teams.setConditional(agent, sheet, condKey, src, dst, value)
    }
    const character: ICachedCharacter = {
      ...initialCharacterData(agent),
      promotion: 5,
      mindscape,
      core,
    }
    const team = useTeam(agent)!
    return (
      <TagContext.Provider
        value={{ src: agent, dst: agent, preset: 'preset0' }}
      >
        <CharCalcProvider
          character={character}
          team={team}
          discIds={character.equippedDiscs}
        >
          <SrcDstDisplayContext.Provider
            value={{
              srcDisplay: { [agent]: agent },
              dstDisplay: {},
              showSrcPicker: false,
              showDstPicker: false,
            }}
          >
            <ConditionalValuesContext.Provider
              value={team.frames[0].conditionals}
            >
              <SetConditionalContext.Provider value={setConditional}>
                <CharMechanicsGroupedDisplay charKey={agent} />
                {target && (
                  <CharacterContext.Provider value={character}>
                    <ResolvedOptTargetProvider team={team}>
                      <EquippedTarget target={target} />
                    </ResolvedOptTargetProvider>
                  </CharacterContext.Provider>
                )}
              </SetConditionalContext.Provider>
            </ConditionalValuesContext.Provider>
          </SrcDstDisplayContext.Provider>
        </CharCalcProvider>
      </TagContext.Provider>
    )
  }
  const sheet = (agent: CharacterKey, mindscape: number, core = 6) => (
    <ThemeProvider theme={theme}>
      <DatabaseContext.Provider
        value={{ database, databases: [database], setDatabase: () => {} }}
      >
        <Sheet agent={agent} mindscape={mindscape} core={core} />
      </DatabaseContext.Provider>
    </ThemeProvider>
  )
  const view = render(sheet(key, initialMindscape))
  return {
    onChange,
    setTeammate(mate: CharacterKey | null, slot: 0 | 1 = 0) {
      if (mate) database.chars.getOrCreate(mate)
      act(() => database.teams.setTeammate(key, mate, slot))
    },
    setTeammateCore(mate: CharacterKey, core: number) {
      act(() => {
        database.chars.set(mate, { promotion: 5, core })
      })
    },
    show(agent: CharacterKey, mindscape: number, core = 6) {
      database.teams.getOrCreate(agent)
      view.rerender(sheet(agent, mindscape, core))
    },
  }
}

// 3.4 char_Aria_gen.json:192–216. The field shows the bonus alone.
it('shows Aria’s Core Anomaly Proficiency once at the selected rank', () => {
  const { show } = renderSheet('Aria', 0, ['listConditional', 'numConditional'])
  expectField('Anomaly Proficiency', '90')
  show('Aria', 0, 0)
  expectField('Anomaly Proficiency', '45')
}, 20000)

function toggle(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
}

function checkLuminize(label: string, attribute: string) {
  const output = screen.getByLabelText('Equipped target')
  const title = `${attribute} · ${label}`
  expect(output.parentElement!.textContent).toContain(title)
  const damage = Number(output.textContent)
  expect(damage).toBeGreaterThan(0)
  const row = screen.getByText(label, { selector: 'li *' }).closest('li')!
  expect(row.textContent).toContain(title)
  const key = allAttributeKeys.find((key) => key === attribute.toLowerCase())
  const swatch = document.createElement('span')
  if (key) swatch.style.color = theme.palette[key].main
  for (const container of [row, output.parentElement!]) {
    const text = within(container).getByText(label)
    const actual = getComputedStyle(text).color
    expect(actual).toBe(
      key ? swatch.style.color : getComputedStyle(container).color
    )
  }
  expect(within(row).getByText(valueString(damage))).toBeTruthy()
  return damage
}

function chooseContributor(name: string, agent: string) {
  const field = screen.getByRole('combobox', { name })
  const option = within(field).getByRole<HTMLOptionElement>('option', {
    name: agent,
  })
  fireEvent.change(field, { target: { value: option.value } })
}

// ZZZ 3.4 stats/Data/Characters/{Aria,Remielle}.json and char_Aria_gen.json:192–216.
// char_Remielle_gen.json:210,266–278: Lv.1 Assist, Core F, two Anomaly agents.
// #172 ordinary estimate with three Voidflares and the default 953 DEF.
it('updates ordinary Luminize on the sheet and saved Optimize target with Aria’s Core', async () => {
  await loadTeamSheets(['Nicole'], [])
  const { setTeammate, setTeammateCore } = renderSheet('Remielle', 0, [], {
    sheet: 'Remielle',
    name: 'assist_luminize_dmg',
    dim: 'derivedDmg',
  })
  setTeammate('Aria')
  const atk = 124 + 59 * 7.4992 + 222
  const squadAtk = (124 + 59 * 6.8214 + 222 + 75) * 0.12
  // Remielle's 170 AP gives 3.4% Refringe and a 34% Luminize increase.
  const mult = 3 * 2.1 * 1.034 * 1.34 * 2 * (794 / (794 + 953))
  const score = () => checkLuminize(remielle.assist_luminize_dmg, 'Ether')
  setTeammateCore('Aria', 0)
  expect(score()).toBeCloseTo((atk + squadAtk) * 1.61 * mult, 6)
  setTeammateCore('Aria', 6)
  const full = (atk + 75 + squadAtk) * 2.06 * mult
  expect(score()).toBeCloseTo(full, 6)
  setTeammate('Nicole', 1)
  expect(screen.getByText(/Multiple possible sources/)).toBeTruthy()
  chooseContributor('Ordinary Voidflare source', 'Aria')
  expect(score()).toBeCloseTo(full, 6)
  setTeammate(null)
  expect(screen.getByText(/Aria.*no longer in the squad/)).toBeTruthy()
  expect(screen.getByLabelText('Equipped target').textContent).toBe('')
}, 20000)

// 3.4 stats/Data/Characters/{Jane,Yanagi}.json, #172 [A, B].
it('uses one selected contributor for all ordinary Luminize skills and the saved target', async () => {
  await loadTeamSheets(['Jane', 'Yanagi'], [])
  const { setTeammate } = renderSheet('Remielle', 0, [], {
    sheet: 'Remielle',
    name: 'assist_luminize_dmg',
    dim: 'derivedDmg',
  })
  setTeammate('Jane')
  const label = remielle.assist_luminize_dmg
  checkLuminize(label, 'Physical')
  setTeammate('Yanagi', 1)
  expect(screen.getByLabelText('Equipped target').textContent).toBe('')
  expect(screen.getByText(/Multiple possible sources/)).toBeTruthy()
  const target = screen.getByLabelText('Equipped target').parentElement!
  expect(getComputedStyle(within(target).getByText(label)).color).toBe(
    getComputedStyle(target).color
  )
  function choose(name: string, attribute: string) {
    chooseContributor('Ordinary Voidflare source', name)
    for (const title of [
      label,
      remielle.ult_luminize_dmg,
      remielle.basic_rainbowsEnd_luminize_dmg,
      remielle.basic_fleetingGrace_luminize_dmg,
    ]) {
      expect(
        screen.getByText(title, { selector: 'li *' }).closest('li')!.textContent
      ).toContain(`${attribute} · ${title}`)
    }
    return checkLuminize(label, attribute)
  }
  const physical = choose('Jane', 'Physical')
  expect(choose('Yanagi', 'Electric')).not.toBe(physical)
  expect(choose('Jane', 'Physical')).toBe(physical)
}, 20000)

// 3.4 tooltips 1000033–34 and stats/Data/Characters/{Jane,Yanagi}.json.
it('labels every active hit on all four ordinary totals and identifies a missing slot', async () => {
  await loadTeamSheets(['Jane', 'Yanagi'], [])
  const { setTeammate } = renderSheet('Remielle', 0, [], {
    sheet: 'Remielle',
    name: 'assist_luminize_dmg',
    dim: 'derivedDmg',
  })
  setTeammate('Jane')
  setTeammate('Yanagi', 1)
  chooseContributor('Ordinary Voidflare source', 'Jane')
  const label = remielle.assist_luminize_dmg
  const repeated = checkLuminize(label, 'Physical')
  chooseContributor('Voidflare 2', 'Yanagi')
  const attributes = 'Physical + Electric + Physical'
  expect(checkLuminize(label, attributes)).not.toBe(repeated)
  for (const title of [
    remielle.ult_luminize_dmg,
    remielle.basic_rainbowsEnd_luminize_dmg,
    remielle.basic_fleetingGrace_luminize_dmg,
  ]) {
    expect(
      screen.getByText(title, { selector: 'li *' }).closest('li')!.textContent
    ).toContain(`${attributes} · ${title}`)
  }
  setTeammate(null, 1)
  expect(
    screen.getByText(/Voidflare 2.*Yanagi.*no longer in the squad/)
  ).toBeTruthy()
  expect(screen.getByLabelText('Equipped target').textContent).toBe('')
  expect(screen.queryByText(label, { selector: 'li *' })).toBeNull()
  chooseContributor('Voidflare 2', 'Jane')
  checkLuminize(label, 'Physical')
  // Restore the squad before comparing Invitation to Bloom and Refringe.
  setTeammate('Yanagi', 1)
  expect(checkLuminize(label, 'Physical')).toBe(repeated)
}, 20000)

// 3.4 char_Remielle_gen.json, Core. Unset is a full store.
it('distinguishes default, explicit counts and zero without losing inactive choices', async () => {
  await loadTeamSheets(['Jane', 'Yanagi'], [])
  const { setTeammate } = renderSheet('Remielle', 0, [], {
    sheet: 'Remielle',
    name: 'assist_luminize_dmg',
    dim: 'derivedDmg',
  })
  setTeammate('Jane')
  setTeammate('Yanagi', 1)
  chooseContributor('Ordinary Voidflare source', 'Jane')
  chooseContributor('Voidflare 3', 'Yanagi')
  const score = () => screen.getByLabelText('Equipped target').textContent
  const full = score()
  expect(Number(full)).toBeGreaterThan(0)
  async function count(index: number) {
    fireEvent.click(screen.getByRole('button', { name: /Stored Voidflares/ }))
    const choices = screen.getAllByRole('menuitem', {
      name: /Stored Voidflares/,
    })
    expect(choices.map((item) => item.textContent)).toEqual(
      ['3 (default)', '3', '2', '1', '0'].map((n) => `Stored Voidflares: ${n}`)
    )
    fireEvent.click(choices[index])
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  }
  await count(1)
  expect(score()).toBe(full)
  await count(2)
  expect(screen.queryByRole('combobox', { name: 'Voidflare 3' })).toBeNull()
  const two = checkLuminize(remielle.assist_luminize_dmg, 'Physical')
  await count(3)
  expect(Number(score())).toBeCloseTo(two / 2)
  setTeammate(null)
  expect(
    screen.getByText(/Voidflare 1.*Jane.*no longer in the squad/)
  ).toBeTruthy()
  expect(score()).toBe('')
  await count(4)
  expect(score()).toBe('0')
  expect(screen.getByText(/No stored Voidflares/)).toBeTruthy()
  expect(screen.queryByText(/Ordinary Luminize is an estimate/)).toBeNull()
  // Yanagi moved to the first teammate slot when Jane left.
  setTeammate('Jane', 1)
  await count(0)
  expect(score()).toBe(full)
}, 20000)

// v3.4 stats/Data/Characters/{Anby,Sunbringer}.json and char_Remielle_gen.json M1.
it.each([
  'assist_specialLuminize_dmg',
  'ult_specialLuminize_dmg',
  'basic_rainbowsEnd_specialLuminize_dmg',
  'basic_fleetingGrace_specialLuminize_dmg',
] as const)(
  'keeps saved %s on the sheet and in Optimize only with M1',
  (name) => {
    const ref = { sheet: 'Remielle', name, dim: 'derivedDmg' } as const
    const saved = validateFormulaRef(JSON.parse(JSON.stringify(ref)))
    expect(saved).toEqual(ref)
    const { show, setTeammate } = renderSheet('Remielle', 0, [], saved)
    const label = remielle[name]
    function unavailable() {
      expect(screen.getByLabelText('Equipped target').textContent).toBe('')
      expect(screen.queryByText(label, { selector: 'li *' })).toBeNull()
    }
    setTeammate('Anby')
    unavailable()
    show('Remielle', 1)
    checkLuminize(label, 'Electric')
    setTeammate(null)
    checkLuminize(label, 'Lumiflux')
    expect(screen.getByText(/With no teammate.*Lumiflux/)).toBeTruthy()
    setTeammate('Sunbringer')
    checkLuminize(label, 'Fire')
  },
  20_000
)

// #264: one store holds both kinds. Anby supplies the ordinary Voidflares and
// Attribute Flux.
it.each([
  'assist_fullStoreLuminize_dmg',
  'ult_fullStoreLuminize_dmg',
  'basic_rainbowsEnd_fullStoreLuminize_dmg',
  'basic_fleetingGrace_fullStoreLuminize_dmg',
] as const)(
  'shows saved %s on the sheet and in Optimize while every kind it holds is available',
  async (name) => {
    const ref = { sheet: 'Remielle', name, dim: 'derivedDmg' } as const
    const saved = validateFormulaRef(JSON.parse(JSON.stringify(ref)))
    expect(saved).toEqual(ref)
    const { setTeammate } = renderSheet('Remielle', 1, [], saved)
    const label = remielle[name]
    const equipped = () => screen.getByLabelText('Equipped target').textContent
    const row = () =>
      screen.queryByText(label, { selector: 'li *' })?.closest('li')
    setTeammate('Anby')
    const full = Number(equipped())
    expect(full).toBeGreaterThan(0)
    expect(row()?.textContent).toContain(valueString(full))
    // 1 ordinary Voidflare leaves 2 Special ones
    fireEvent.click(screen.getByRole('button', { name: /Stored Voidflares/ }))
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Stored Voidflares: 1' })
    )
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    const mixed = Number(equipped())
    expect(mixed).toBeGreaterThan(0)
    expect(mixed).not.toBe(full)
    expect(row()?.textContent).toContain(valueString(mixed))
    // Solo, the ordinary Voidflare has no source
    setTeammate(null)
    expect(equipped()).toBe('')
    expect(row()).toBeUndefined()
  },
  20_000
)

// #266. 3.4 stats/Data/Characters/{Jane,Yanagi}.json: Jane, next in the
// squad, supplies Attribute Flux and Yanagi the ordinary Voidflares.
it('labels what the full store holds on the sheet and in Optimize', async () => {
  await loadTeamSheets(['Jane', 'Yanagi'], [])
  const { setTeammate } = renderSheet('Remielle', 1, [], {
    sheet: 'Remielle',
    name: 'assist_fullStoreLuminize_dmg',
    dim: 'derivedDmg',
  })
  setTeammate('Jane')
  setTeammate('Yanagi', 1)
  chooseContributor('Ordinary Voidflare source', 'Yanagi')
  const label = remielle.assist_fullStoreLuminize_dmg
  function contents(store: string, attribute?: 'electric' | 'physical') {
    const output = screen.getByLabelText('Equipped target')
    expect(Number(output.textContent)).toBeGreaterThan(0)
    const row = screen.getByText(label, { selector: 'li *' }).closest('li')!
    for (const container of [row, output.parentElement!]) {
      expect(container.textContent).toContain(`${store} · ${label}`)
      const swatch = document.createElement('span')
      if (attribute) swatch.style.color = theme.palette[attribute].main
      expect(getComputedStyle(within(container).getByText(label)).color).toBe(
        attribute ? swatch.style.color : getComputedStyle(container).color
      )
    }
  }
  async function count(name: string) {
    fireEvent.click(screen.getByRole('button', { name: /Stored Voidflares/ }))
    fireEvent.click(screen.getByRole('menuitem', { name }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  }
  // Both counts unset: a full ordinary store
  contents('3 Electric', 'electric')
  await count('Stored Voidflares: 1')
  contents('2 Special Physical + 1 Electric')
  await count('Stored Voidflares: 0')
  contents('3 Special Physical', 'physical')
  await count('Stored Voidflares: 2')
  chooseContributor('Voidflare 2', 'Jane')
  contents('1 Special Physical + 1 Electric + 1 Physical')
}, 20_000)

// #264, #266. 3.4 char_Remielle_gen.json:270,285: Phase Flow clears Special
// Voidflares, so only a store without them stays available.
it('shows no live full-store value while a kind it holds is unavailable', async () => {
  const { setTeammate } = renderSheet('Remielle', 1, [], {
    sheet: 'Remielle',
    name: 'assist_fullStoreLuminize_dmg',
    dim: 'derivedDmg',
  })
  setTeammate('Anby')
  const label = remielle.assist_fullStoreLuminize_dmg
  const equipped = () => screen.getByLabelText('Equipped target').textContent
  const row = () =>
    screen.queryByText(label, { selector: 'li *' })?.closest('li')
  async function choose(from: string | RegExp, to: string, index = 0) {
    fireEvent.click(screen.getAllByRole('button', { name: from })[index])
    fireEvent.click(screen.getByRole('menuitem', { name: to }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  }
  await choose('Phase Flow and Radiant Turn inactive', 'Phase Flow active')
  // A full ordinary store holds no Special Voidflares to clear
  expect(Number(equipped())).toBeGreaterThan(0)
  expect(row()?.textContent).toContain(`3 Electric · ${label}`)
  await choose(/Stored Voidflares/, 'Stored Voidflares: 1')
  expect(equipped()).toBe('')
  expect(row()).toBeUndefined()
  await choose(/Stored Voidflares/, 'Stored Voidflares: 0')
  expect(equipped()).toBe('')
  expect(row()).toBeUndefined()
  // Optimize still names what the unavailable store holds
  expect(
    screen.getByLabelText('Equipped target').parentElement!.textContent
  ).toContain(`3 Special Electric · ${label}`)
  await choose('Phase Flow active', 'Phase Flow and Radiant Turn inactive')
  expect(Number(equipped())).toBeGreaterThan(0)
}, 20_000)

// #266: each target names the kind of store it describes.
it('explains the shared store beside the full-store and single-kind targets', () => {
  const { setTeammate } = renderSheet('Remielle', 1)
  setTeammate('Anby')
  const note = (pattern: RegExp) => screen.getByText(pattern)
  const fullStore = note(/push out the oldest Special/)
  expect(fullStore.textContent).toMatch(/Stored Voidflares.*\b0\b/)
  expect(note(/ordinary Voidflares only/)).toBeTruthy()
  expect(note(/Special Voidflares only/)).toBeTruthy()
  expect(screen.queryByText(/calculated separately/)).toBeNull()
  expect(screen.queryByText(/Mixed stores.*unverified/)).toBeNull()
})

// ZZZ 3.4, #172 [B]. Anby supplies Attribute Flux without Invitation to Bloom.
it('shares Remielle’s buff windows across her sheet and Optimize', async () => {
  const { setTeammate } = renderSheet('Remielle', 2, [], {
    sheet: 'Remielle',
    name: 'assist_specialLuminize_dmg',
    dim: 'derivedDmg',
  })
  setTeammate('Anby')
  const buttons = (name: string) => screen.getAllByRole('button', { name })
  async function choose(
    from: string,
    index: number,
    to: string,
    count: number
  ) {
    fireEvent.click(buttons(from)[index])
    fireEvent.click(screen.getByRole('menuitem', { name: to }))
    expect(buttons(to)).toHaveLength(count)
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  }
  const phase = 'Phase Flow active'
  const radiant = 'Radiant Turn only (60s from last entry)'
  await choose('Phase Flow and Radiant Turn inactive', 0, phase, 3)
  expectField(remielle.m1_anomaly_dmg_, '10%')
  await choose(phase, 2, radiant, 3)
  expectField(remielle.m1_anomaly_dmg_, '0%')
  expect(screen.getByLabelText('Equipped target').textContent).toBe('')
  expect(
    screen.queryByText(remielle.assist_specialLuminize_dmg, {
      selector: 'li *',
    })
  ).toBeNull()
  expect(screen.getByText(/Phase Flow cleared the store/)).toBeTruthy()
  expect(screen.queryByLabelText('Stored Special Voidflares')).toBeNull()

  await choose(radiant, 0, 'Phase Flow and Radiant Turn inactive', 3)
  const checkTarget = () =>
    checkLuminize(remielle.assist_specialLuminize_dmg, 'Electric')
  const expired = checkTarget()
  await choose('Prismatic buffs inactive', 0, 'Prismatic active', 2)
  const active = checkTarget()
  expect(active).toBeGreaterThan(expired)
  const lingering = 'Prismatic removed (within 8s)'
  await choose('Prismatic active', 1, lingering, 2)
  expectField(remielle.m2_anomaly_defIgn_, '15%')
  expect(checkTarget()).toBe(active)
  await choose(lingering, 0, 'Prismatic buffs inactive', 2)
  expect(checkTarget()).toBe(expired)
}, 20_000)

const specialSources = {
  entry: 'Battlefield entry',
  refill: 'M4 refill',
  spent: 'Refill spent',
  fourth: 'M6 fourth hit',
}
const buffWindows = {
  inactive: 'Phase Flow and Radiant Turn inactive',
  phase: 'Phase Flow active',
  radiant: 'Radiant Turn only (60s from last entry)',
}

function renderSpecialVoidflares(mindscape: number) {
  const { show, setTeammate } = renderSheet('Remielle', mindscape, [], {
    sheet: 'Remielle',
    name: 'assist_specialLuminize_dmg',
    dim: 'derivedDmg',
  })
  setTeammate('Anby')
  const querySelect = () =>
    screen.queryByRole<HTMLSelectElement>('combobox', {
      name: 'Special Voidflare source',
    })
  const select = () => querySelect()!
  // Without the selector, each read checks every element of the sheet.
  const equipped = () =>
    screen.getByLabelText('Equipped target', { selector: 'output' }).textContent
  return {
    show,
    querySelect,
    select,
    equipped,
    score: () => Number(equipped()),
    choices: () => Array.from(select().options, (option) => option.text),
    choose(name: string) {
      const option = within(select()).getByRole<HTMLOptionElement>('option', {
        name,
      })
      fireEvent.change(select(), { target: { value: option.value } })
      expect(select().selectedOptions[0].text).toBe(name)
    },
    bold(value: string) {
      expect(
        screen.getAllByText(value, { selector: 'strong' }).length
      ).toBeGreaterThan(0)
    },
    specialRow: () =>
      screen
        .queryByText(remielle.assist_specialLuminize_dmg, { selector: 'li *' })
        ?.closest('li'),
    async window(from: string, to: string) {
      fireEvent.click(screen.getAllByRole('button', { name: from })[0])
      fireEvent.click(screen.getByRole('menuitem', { name: to }))
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    },
  }
}

// 3.4 char_Remielle_gen.json, Core and M1/M4/M6.
it('offers the Special Voidflare sources each Mindscape unlocks', () => {
  const { show, querySelect, choices, bold } = renderSpecialVoidflares(0)
  const { entry, refill, spent } = specialSources
  expect(querySelect()).toBeNull()
  show('Remielle', 1)
  expect(choices()).toEqual([entry])
  bold('2.5%')
  bold('60s')
  bold('3')
  show('Remielle', 4)
  expect(choices()).toEqual([entry, refill, spent])
}, 20_000)

it('refills an empty Special Voidflare store at M4', () => {
  const { choose, equipped, score, bold, specialRow } =
    renderSpecialVoidflares(4)
  const full = score()
  expect(full).toBeGreaterThan(0)
  fireEvent.change(
    screen.getByRole('combobox', { name: 'Stored Special Voidflares' }),
    { target: { value: '4' } }
  )
  expect(equipped()).toBe('0')
  expect(specialRow()?.textContent).toContain(valueString(0))
  choose(specialSources.refill)
  expect(screen.getByText(/Full refill/).textContent).toBe('Full refill (3)')
  bold('3')
  expect(score()).toBe(full)
}, 20_000)

it('shows no Special Luminize value once the M4 refill is spent', () => {
  const { choose, equipped, score, specialRow } = renderSpecialVoidflares(4)
  const full = score()
  choose(specialSources.spent)
  expect(screen.getByText(/The refill has been used/)).toBeTruthy()
  expect(equipped()).toBe('')
  expect(specialRow()).toBeUndefined()
  choose(specialSources.entry)
  expect(score()).toBe(full)
}, 20_000)

it('quarters Special Luminize for the M6 fourth hit and flags it as locked at M5', () => {
  const { show, choose, score, bold } = renderSpecialVoidflares(6)
  const m6 = score()
  expect(m6).toBeGreaterThan(0)
  choose(specialSources.fourth)
  bold('25%')
  expect(score()).toBeCloseTo(m6 / 4)
  show('Remielle', 5)
  expect(screen.getByText(/This source requires/).textContent).toContain('M6')
  expect(score()).toBe(0)
  // A locked source can still be swapped for an unlocked one.
  choose(specialSources.refill)
}, 20_000)

it('clears the Special Voidflare refill through Phase Flow and Radiant Turn', async () => {
  const { select, choose, score, window } = renderSpecialVoidflares(5)
  const { refill, spent } = specialSources
  const { inactive, phase, radiant } = buffWindows
  choose(refill)
  await window(inactive, phase)
  expect(select().disabled).toBe(true)
  expect(score()).toBe(0)
  await window(phase, radiant)
  expect(select().selectedOptions[0].text).toBe(spent)
  expect(screen.queryByRole('option', { name: refill })).toBeNull()
  expect(score()).toBe(0)
}, 20_000)

it('keeps the M6 fourth hit available during Radiant Turn', async () => {
  const { choose, score, window } = renderSpecialVoidflares(6)
  const m6 = score()
  expect(m6).toBeGreaterThan(0)
  await window(buffWindows.inactive, buffWindows.radiant)
  choose(specialSources.fourth)
  expect(score()).toBeCloseTo(m6 / 4)
}, 20_000)

function expectField(label: string, ...values: string[]) {
  const rows = screen.getAllByText(label)
  expect(rows).toHaveLength(values.length)
  rows.forEach((row, i) => {
    expect(within(row.closest('li')!).getByText(values[i])).toBeTruthy()
  })
}

function expectReadableMindscape(
  name: string,
  description: RegExp,
  flavor: RegExp
) {
  // Collapsed text stays mounted, so check the expand arrow as well.
  const arrowCount = () =>
    screen.queryAllByTestId('KeyboardArrowDownIcon').length
  const collapsed = arrowCount()
  fireEvent.click(screen.getByText(name))
  expect(arrowCount()).toBe(collapsed - 1)
  expect(screen.getByText(description)).toBeTruthy()
  expect(screen.getByText(flavor)).toBeTruthy()
  fireEvent.click(screen.getByText(name))
  expect(arrowCount()).toBe(collapsed)
}

function expectClaretM0() {
  expectReadableMindscape(
    'Bloodstained Chronicle',
    /Gash Buildup Rate increases by 20%/,
    /The girl turns the pages/
  )
  expect(
    screen.queryByRole('button', { name: claret.lacerationTriggered })
  ).toBeNull()
  expect(
    screen.getByRole('button', { name: claret.crimsonInscription })
  ).toBeTruthy()
  expect(screen.queryByText('Maim DMG Multiplier Increase')).toBeNull()
  expect(screen.queryByText('Electric Direct DMG RES Ignore')).toBeNull()
}

it('keeps all six Mindscapes readable at M0 with only Core Passive Crimson Inscription available', () => {
  renderSheet('Claret', 0, ['crimsonInscription', 'lacerationTriggered'])
  for (const { name } of Object.values(claretGenerated.mindscapes))
    expect(screen.getByText(name)).toBeTruthy()

  expectClaretM0()
  expectField('Gash Buildup Rate', '50%')
  toggle(claret.crimsonInscription)
  expectField('Gash Buildup Rate', '0%')
})

it('unlocks Laceration and Maim at M1 and shares Crimson Inscription with M2', () => {
  const { show } = renderSheet('Claret', 1)
  expectField('Maim DMG Multiplier Increase', '130%')
  toggle(claret.lacerationTriggered)
  expectField('Gash Buildup Rate', '0%', '20%')
  expect(screen.queryByText('Electric Direct DMG RES Ignore')).toBeNull()
  toggle(claret.crimsonInscription)
  expectField('Gash Buildup Rate', '50%', '20%')

  show('Claret', 2)
  const inscriptions = () =>
    screen.getAllByRole('button', { name: claret.crimsonInscription })
  expect(inscriptions()).toHaveLength(2)
  expectField('Electric Direct DMG RES Ignore', '18%')
  fireEvent.click(inscriptions()[1])
  expectField('Gash Buildup Rate', '0%', '20%')
  expectField('Electric Direct DMG RES Ignore', '0%')
  fireEvent.click(inscriptions()[0])
  expectField('Gash Buildup Rate', '50%', '20%')
  expectField('Electric Direct DMG RES Ignore', '18%')
}, 20_000)

it('keeps Anby’s M1 usable at M5 and M6 and unlocks Charge only at M6', () => {
  const { show } = renderSheet('Anby', 5)
  const expectChargingField = () =>
    expectReadableMindscape(
      'Charging Field',
      /she gains 8 stacks of Charge/,
      /Coils of electricity flickered over her fingertips/
    )
  expectChargingField()
  expect(screen.queryByRole('button', { name: anby.m6Cond })).toBeNull()
  toggle(anby.m1Cond)
  expectField('Energy Generation Rate', '12%')
  expectField('Not part of Energy Regen', '12%')

  show('Anby', 6)
  expectChargingField()
  toggle(anby.m6Cond)
  // 3.4 HakushinData c89ce79, character/1011.json:1451 and 1475. Mindscape
  // 2's bonus needs a Stunned enemy
  expectField('Basic Attack: Thunderbolt DMG Bonus', '0%')
  expectField('Basic DMG Bonus', '45%')
  expectField('Dash DMG Bonus', '45%')
  expect(screen.queryByText('EX Special DMG Bonus')).toBeNull()
  toggle(anby.m1Cond)
  expectField('Energy Generation Rate', '0%')
}, 20_000)

// 3.4 HakushinData c89ce79, character/1181.json:1603; ZenlessData eb8d56d0,
// Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_Talent_03.json:300
it('labels Grace’s Mindscape 4 Energy Generation Rate with the two attacks and keeps its note', () => {
  const label =
    'Basic Attack: High-Pressure Spike and Dash Attack: Quick Inspection Energy Generation Rate'
  const { show } = renderSheet('Grace', 3)
  expect(
    screen.queryByRole('button', { name: 'Upon launching EX Special Attack' })
  ).toBeNull()
  expect(screen.queryByText(label)).toBeNull()
  expect(screen.queryByText('Energy Generation Rate')).toBeNull()

  show('Grace', 4)
  expectField(label, '0%')
  expectField('Not part of Energy Regen', '0%')
  expect(screen.queryByText('Energy Generation Rate')).toBeNull()

  toggle('Upon launching EX Special Attack')
  expectField(label, '20%')
  expectField('Not part of Energy Regen', '20%')
  expect(screen.queryByText('Energy Generation Rate')).toBeNull()

  toggle('Upon launching EX Special Attack')
  expectField(label, '0%')
}, 20_000)

// 3.4 HakushinData c89ce79, character/1591.json:1605
it('shows Sigrid’s Stun DMG Multiplier for direct hits while in Aerial Patrol Spear', () => {
  renderSheet('Sigrid', 0)
  expectField('Direct DMG Stun DMG Multiplier', '0%')
  toggle(sigrid.aerialPatrolSpear)
  expectField('Direct DMG Stun DMG Multiplier', '20%')
}, 20_000)

// 3.4 HakushinData c89ce79, character/1591.json, Talents 1 and 6.
it('keeps Sigrid’s descriptions readable and unlocks overflow at M1 and stage bonuses at M6', () => {
  const { show } = renderSheet('Sigrid', 0, ['overflow'])
  const overflow = 'Next Converging Spear after overflow'
  expectReadableMindscape(
    'Long, Long Ago',
    /When activations exceed the stored/,
    /Lady Sunbringer lifted/
  )
  expect(screen.queryByRole('button', { name: overflow })).toBeNull()
  expect(screen.queryByText(sigrid.m1_atk_)).toBeNull()
  expect(screen.queryByText(sigrid.m1_overflow_addlMult_)).toBeNull()

  show('Sigrid', 1)
  expectField(sigrid.m1_atk_, '25%')
  expectField(sigrid.m1_overflow_addlMult_, '100%')
  toggle(overflow)
  expectField(sigrid.m1_overflow_addlMult_, '0%')

  show('Sigrid', 5)
  expectReadableMindscape(
    'Knight of the Skies',
    /There is no more limit on the number of times/,
    /Ancient legends tell/
  )
  expect(
    screen.queryAllByText(/Converging Spear stage [123] final hit/)
  ).toHaveLength(0)

  show('Sigrid', 6)
  expectField(sigrid.m6_stage1_addlMult_, '80%')
  expectField(sigrid.m6_stage2_addlMult_, '90%')
  expectField(sigrid.m6_stage3_addlMult_, '100%')
  toggle(overflow)
  expectField(sigrid.m1_overflow_addlMult_, '100%')
}, 20_000)

it('preserves Laceration when Claret drops to M0 and returns to M1', () => {
  const { show, onChange } = renderSheet('Claret', 1)
  toggle(claret.lacerationTriggered)
  expectField('Gash Buildup Rate', '0%', '20%')
  onChange.mockClear()

  show('Claret', 0)
  expectClaretM0()
  expectField('Gash Buildup Rate', '0%')

  show('Claret', 1)
  expect(onChange).not.toHaveBeenCalled()
  expectField('Gash Buildup Rate', '0%', '20%')
  toggle(claret.lacerationTriggered)
  expectField('Gash Buildup Rate', '0%', '0%')
}, 20_000)

it('uses the new agent’s unlocks when switching from M6 Anby to M0 Claret', () => {
  const { show } = renderSheet('Anby', 6)
  expect(screen.getByRole('button', { name: anby.m6Cond })).toBeTruthy()
  show('Claret', 0)
  expect(screen.queryByText('Charging Field')).toBeNull()
  expect(screen.queryByRole('button', { name: anby.m6Cond })).toBeNull()
  expectField('Gash Buildup Rate', '0%')
  expectClaretM0()
}, 20_000)

it('keeps Sunbringer’s bonus Embermark skill list out of the tab order until M4', () => {
  const { show } = renderSheet('Sunbringer', 3)
  const name = /Skill that builds up bonus Embermark/
  expect(screen.queryByRole('button', { name })).toBeNull()

  show('Sunbringer', 4)
  const skill = screen.getByRole('button', { name })
  expect(skill.tabIndex).toBe(0)
}, 20_000)
