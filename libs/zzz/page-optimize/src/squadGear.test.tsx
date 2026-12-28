import { SandboxStorage } from '@genshin-optimizer/common/database'
import {
  type CharacterKey,
  discSlotToMainStatKeys,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { act, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import discNames from '../../dm-localization/assets/locales/en/discNames_gen.json'
import sheetLabels from '../../localization/assets/locales/en/sheet.json'
import { open, score } from './squadTestFixture'

type Gear = {
  key: 'ProtoPunk' | WengineKey
  wearer: CharacterKey
  /** The name of its switch in a saved squad, and on the card */
  setting: string
  label: RegExp
  /** Another setting, as a slider: its name and its highest value */
  buildUp?: [string, number]
  /** Billy's damage with the switch on, then with the slider at its highest */
  gain: number[]
  /** The wearer's own damage with everything on, if it isn't the same */
  wearerGain?: number
}

// Phase 1 values, ZZZ 3.4: dm-localization/assets/locales/en/{disc,wengine}_*_gen.json.
// Billy has 19.4% CRIT Rate (stats/Data/Characters/Billy.json, Core F), 50% CRIT DMG
// and no DMG Bonus. Nicole has 5% CRIT Rate.
const gears: Gear[] = [
  {
    key: 'ProtoPunk',
    wearer: 'Ben',
    setting: 'def_assist_or_evasive_assist',
    label: /triggers a Defensive Assist or Evasive Assist/,
    gain: [1.15],
  },
  {
    key: 'UnfetteredGameBall',
    wearer: 'Nicole',
    setting: 'anomaly_counter',
    label: /Attribute Counter effect/,
    gain: [(1 + 0.314 * 0.5) / (1 + 0.194 * 0.5)],
    wearerGain: (1 + 0.17 * 0.5) / (1 + 0.05 * 0.5),
  },
  {
    key: 'WeepingCradle',
    wearer: 'Rina',
    setting: 'attack',
    label: /Attacks from the equipper/,
    buildUp: ['stacks', 6],
    gain: [1.1, 1.202],
  },
]

/** The squad of `main`, in which only `wearer` has the gear */
function squad(key: Gear['key'], wearer: CharacterKey, main: CharacterKey) {
  const storage = new SandboxStorage()
  const database = new ZzzDatabase(1, storage, validation)
  const { chars, discs, teams, wengines } = database
  for (const member of [main, wearer]) chars.getOrCreate(member)
  teams.getOrCreate(main)
  if (wearer !== main) teams.setTeammate(main, wearer, 0)
  teams.setTargetHit(main, {
    sheet: main,
    name: 'standardDmgInst',
    dim: 'standardDmg',
  })
  teams.setTargetSettings(main, { critMode: 'avg' })
  if (key === 'ProtoPunk')
    for (const slotKey of ['1', '2', '3', '4'] as const)
      discs.new({
        slotKey,
        setKey: key,
        rarity: 'S',
        level: 0,
        mainStatKey: discSlotToMainStatKeys[slotKey][0],
        substats: [],
        location: wearer,
        lock: false,
        trash: false,
      })
  else wengines.new({ ...initialWengine(key), location: wearer })
  return { storage, database }
}

const switchOf = ({ label }: Gear) =>
  screen.getByRole('button', { name: label })
const isOn = (gear: Gear) =>
  switchOf(gear).getAttribute('aria-pressed') === 'true'
const slider = () => screen.getByRole<HTMLInputElement>('slider')

it('drops an empty teammate disc card and restores only the active section on re-equip', async () => {
  i18n.addResourceBundle('en', 'discNames_gen', discNames)
  const { database } = squad('ProtoPunk', 'Ben', 'Billy')
  const id = database.chars.get('Ben')!.equippedDiscs['4']!
  open(database, 'Billy')
  await screen.findByRole('status', {}, { timeout: 10000 })
  const card = () =>
    screen.queryByRole('heading', { name: discNames.ProtoPunk })
  expect(card()).toBeTruthy()
  act(() => {
    database.discs.set(id, { location: '' })
  })
  expect(card()).toBeNull()
  act(() => {
    database.discs.set(id, { location: 'Ben' })
  })
  expect(card()).toBeTruthy()
  expect(screen.queryByRole('heading', { name: '2-Set' })).toBeNull()
  expect(screen.getByRole('heading', { name: '4-Set' })).toBeTruthy()
})

describe.each(gears)('$key', (gear) => {
  const { key, wearer, setting, buildUp, gain } = gear
  const { wearerGain = gain.at(-1)! } = gear

  it('changes the main Agent’s damage with the switches on the teammate’s card', async () => {
    const { database } = squad(key, wearer, 'Billy')
    open(database, 'Billy')
    await screen.findByRole('status', {}, { timeout: 10000 })
    const off = score()
    expect(off).toBeGreaterThan(0)
    expect(isOn(gear)).toBe(false)
    fireEvent.click(switchOf(gear))
    expect(isOn(gear)).toBe(true)
    expect(score() / off).toBeCloseTo(gain[0], 8)
    if (buildUp) {
      fireEvent.change(slider(), { target: { value: buildUp[1] } })
      expect(score() / off).toBeCloseTo(gain[1], 8)
    }
    fireEvent.click(switchOf(gear))
    expect(isOn(gear)).toBe(false)
    expect(score()).toBe(off)
  }, 20000)

  // A setting is saved for every target, or once was for the main Agent alone
  it.each([
    ['a teammate wears it', 'Billy', null],
    ['a teammate wears it', 'Billy', 'Billy'],
    ['the main Agent wears it', wearer, null],
    ['the main Agent wears it', wearer, wearer],
  ] as const)(
    'stays on in a saved squad where %s (%s, target %s)',
    async (_, main, dst) => {
      const { storage, database } = squad(key, wearer, main)
      const view = open(database, main)
      await screen.findByRole('status', {}, { timeout: 10000 })
      const off = score()
      view.unmount()
      const settings = [[setting, 1] as const, ...(buildUp ? [buildUp] : [])]
      for (const [name, value] of settings)
        database.teams.setConditional(main, key, name, wearer, dst, value)
      open(new ZzzDatabase(1, storage, validation), main)
      if (main === 'Billy') {
        expect(isOn(gear)).toBe(true)
        if (buildUp) expect(slider().value).toBe(`${buildUp[1]}`)
        expect(score() / off).toBeCloseTo(gain.at(-1)!, 8)
      } else expect(score() / off).toBeCloseTo(wearerGain, 8)
    },
    20000
  )
})

// The teammate's card has to explain the stat like the wearer's sheet (#773).
// Phase 1 in ZZZ 3.4: dm-localization/assets/locales/en/wengine_SpringEmbrace_gen.json
it.each(['Billy', 'Ben'] as const)(
  'shows %s what Spring Embrace on Ben gives, and that it isn’t part of Energy Regen',
  async (main) => {
    i18n.addResourceBundle('en', 'sheet', sheetLabels)
    open(squad('SpringEmbrace', 'Ben', main).database, main)
    await screen.findByRole('status', {}, { timeout: 10000 })
    fireEvent.click(screen.getByRole('button', { name: /When attacked/ }))
    const row = (
      await screen.findByText('Squad Energy Generation Rate')
    ).closest('li')
    expect(row?.textContent).toMatch(/Not part of Energy Regen.*10%/)
    expect(screen.queryByText('Energy Regen')).toBeNull()
  },
  20000
)
