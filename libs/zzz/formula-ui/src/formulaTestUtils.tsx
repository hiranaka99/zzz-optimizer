import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CompareBuild } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  CompareCalcContext,
  FieldsDisplay,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import type { Tag, TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  enemyDebuff,
  formulaCatalog,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { listsFormula } from './catalogListing'
import { ZzzSheetUiProviders } from './char/CharCalcProvider'

export type Setup = {
  mindscape?: number
  /** 0 by default */
  potential?: number
  /** Look up the hit on another sheet: the W-Engine’s or a teammate’s. */
  sheet?: WengineKey | CharacterKey
  /** Extra entries for the character, e.g. buffs or a W-Engine */
  member?: TagMapNodeEntries
  /** Extra entries for the team or the enemy */
  team?: TagMapNodeEntries
  /** The character's own conditionals */
  conds?: Record<string, number>
  /** The level of every skill but the Core Skill, 12 by default */
  skillLevel?: number
  /** Teammates, at the same levels */
  squad?: CharacterKey[]
  /** The Mindscape of each teammate, 0 by default */
  squadMindscape?: Partial<Record<CharacterKey, number>>
  /** The Potential level of each teammate, 0 by default */
  squadPotential?: Partial<Record<CharacterKey, number>>
  /** Extra entries for each teammate, e.g. their W-Engine and Drive Discs */
  squadMember?: Partial<Record<CharacterKey, TagMapNodeEntries>>
}

// A Lv60 character, skills 12, against a Lv60 enemy with 953 DEF that is not
// Stunned, does not resist, and takes no more or less DMG than usual
export function calc(
  key: CharacterKey,
  {
    member = [],
    team = [],
    conds = {},
    mindscape = 0,
    potential = 0,
    skillLevel = 12,
    squad = [],
    squadMindscape = {},
    squadPotential = {},
    squadMember = {},
  }: Setup
) {
  const character = (key: CharacterKey, mindscape: number, potential = 0) =>
    charTagMapNodeEntries({
      key,
      level: 60,
      promotion: 5,
      mindscape,
      potential,
      basic: skillLevel,
      dodge: skillLevel,
      special: skillLevel,
      assist: skillLevel,
      chain: skillLevel,
      core: 6,
    })
  const data: TagMapNodeEntries = [
    ...teamData([key, ...squad]),
    ...withMember(key, ...character(key, mindscape, potential), ...member),
    ...squad.flatMap((teammate) =>
      withMember(
        teammate,
        ...character(
          teammate,
          squadMindscape[teammate] ?? 0,
          squadPotential[teammate]
        ),
        ...(squadMember[teammate] ?? [])
      )
    ),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemyDebuff.common.stun_.add(1.5),
    enemyDebuff.common.unstun_.add(1),
    ...team,
  ]
  return zzzCalculatorWithEntries(data).withTag({
    src: key,
    dst: key,
    preset: 'preset0',
  })
}

/** Rendered text, with the spacing left by (empty in jsdom) stat icons collapsed. */
export function text(node: ReactNode) {
  const content = render(<>{node}</>).container.textContent ?? ''
  return content.replace(/\s+/g, ' ').replace(/\( /g, '(').trim()
}

/** The tag of a hit in the catalog, e.g. `BasicAttackTurboVolt_0:standardDmg` */
export function hitTag(sheet: CharacterKey | WengineKey, name: string): Tag {
  const [hit, dim] = name.split(':')
  const dims = formulaCatalog[sheet]?.[hit]?.dims
  const tag = dims?.[dim ?? Object.keys(dims)[0]]
  if (!tag) throw new Error(`no hit ${sheet} ${name}`)
  return tag
}

export { addSourceNames } from './formulaTestNames.mjs'

/**
 * Opens the formula panel of a hit (a name for `hitTag`) or of a stat's tag, as
 * a player does. Call `addSourceNames` first.
 * @param equipped compares the hit with this setup, as "Build 1" against
 * "Equipped build"
 */
export function openPanel(
  key: CharacterKey,
  hit: string | Tag,
  setup: Setup = {},
  equipped?: Setup
) {
  const equippedCalc = equipped && calc(key, equipped)
  const compare: CompareBuild | undefined = equippedCalc && {
    calc: equippedCalc as Calculator,
    name: 'Equipped build',
    currentName: 'Build 1',
    has: (tag) => listsFormula(equippedCalc, tag),
  }
  const fieldRef =
    typeof hit === 'string' ? hitTag(setup.sheet ?? key, hit) : hit
  render(
    <ThemeProvider theme={theme}>
      <ZzzSheetUiProviders formulaTextCache={new Map()}>
        <CalcContext.Provider value={calc(key, setup) as Calculator}>
          <TagContext.Provider value={{ src: key, dst: key }}>
            <CompareCalcContext.Provider value={compare ?? null}>
              <FieldsDisplay fields={[{ title: 'Hit', fieldRef }]} />
            </CompareCalcContext.Provider>
          </TagContext.Provider>
        </CalcContext.Provider>
      </ZzzSheetUiProviders>
    </ThemeProvider>
  )
  return openRenderedPanel()
}

/** Opens the formula panel of the one hit or stat that is rendered. */
export function openRenderedPanel() {
  fireEvent.click(screen.getByRole('button', { name: /formula$/ }))
  const dialog = screen.getByRole('dialog')
  /** The rows that open a stat. A stat used twice in the formula has two. */
  const statRows = (name: RegExp | string) =>
    within(dialog)
      .queryAllByRole('button', { name })
      .filter((row) => !row.closest('li'))
  /** Opens a stat, then a line below it, and so on. Returns the last lines. */
  function follow(name: RegExp | string, ...path: (RegExp | string)[]) {
    let [row] = statRows(name)
    if (!row) throw new Error(`no stat ${name} in\n${dialog.textContent}`)
    open(row)
    for (const name of path) {
      const next = rowsIn(row).find((row) =>
        typeof name === 'string'
          ? lineText(row) === name
          : name.test(lineText(row))
      )
      if (!next) throw new Error(`no row ${name} in\n${linesOf(row)}`)
      row = next
      open(row)
    }
    return linesOf(row)
  }
  return {
    dialog,
    statRows,
    /** Opens a stat and returns its lines, e.g. `Steam Oven 10%` */
    sources: (name: RegExp | string) => follow(name),
    follow,
  }
}

export function open(row: HTMLElement) {
  if (row.getAttribute('aria-expanded') !== 'true') fireEvent.click(row)
}

const itemsOf = (row: HTMLElement) => [
  ...document.getElementById(row.getAttribute('aria-controls')!)!.children,
]

/** The lines directly below an open row that can be opened themselves. */
export const rowsIn = (row: HTMLElement) =>
  itemsOf(row).flatMap(
    (line) => line.querySelector<HTMLElement>('[aria-expanded]') ?? []
  )

/** The lines directly below an open row, whether or not they can be opened. */
export const linesOf = (row: HTMLElement) =>
  itemsOf(row).map((line) =>
    lineText(line.querySelector('[aria-expanded]') ?? line)
  )

/** The name and value of a line are separate elements. */
const lineText = (line: Element) =>
  [...line.children]
    .map((part) => part.textContent)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
