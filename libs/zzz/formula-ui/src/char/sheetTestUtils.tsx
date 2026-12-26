import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CondValue } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  ConditionalValuesContext,
  DocumentDisplay,
  SetConditionalContext,
  type SetConditionalFunc,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Calculator as ZzzCalculator } from '@genshin-optimizer/zzz/formula'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { type RenderResult, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeAll } from 'vitest'
import {
  addSourceNames,
  calc as buildCalc,
  type Setup,
} from '../formulaTestUtils'
import { useTeammateBuffDisplayData } from '../teammate'
import { loadTeamSheets } from '../teamSheets'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'

/** Loads the sheets of a squad, and all English text. test-setup resets both. */
export function setupSheets(...squad: CharacterKey[]) {
  beforeAll(async () => {
    await loadTeamSheets(squad, [])
    addSourceNames()
  })
}

/** An Agent's settings in the form that the database saves them */
export const condValues = (
  agent: CharacterKey,
  conds: Record<string, number> = {},
  sheet: string = agent
): CondValue[] =>
  Object.entries(conds).map(([condKey, condValue]) => ({
    sheet,
    condKey,
    src: agent,
    dst: null,
    condValue,
  }))

/** An Agent's sheet, with the settings of `setup.conds` chosen */
export function Sheet({
  agent,
  setup = {},
  calc = buildCalc(agent, setup),
  values = condValues(agent, setup.conds),
  update = () => {},
  main = agent,
  children = <CharMechanicsGroupedDisplay charKey={agent} />,
}: {
  agent: CharacterKey
  setup?: Setup
  /** Instead of `setup` */
  calc?: ZzzCalculator
  values?: CondValue[]
  update?: SetConditionalFunc
  /** The Agent whose page it is on */
  main?: CharacterKey
  children?: ReactNode
}) {
  return (
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calc as Calculator}>
        <TagContext.Provider value={{ src: main, dst: main }}>
          <SetConditionalContext.Provider value={update}>
            <ConditionalValuesContext.Provider value={values}>
              {children}
            </ConditionalValuesContext.Provider>
          </SetConditionalContext.Provider>
        </TagContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
}

export const renderSheet = (
  agent: CharacterKey,
  setup?: Setup,
  update?: SetConditionalFunc
) => render(<Sheet agent={agent} setup={setup} update={update} />)

/** An Agent's settings and buffs, as the page of a teammate shows them */
export const TeammateCard = ({
  teammate,
  main,
  mindscape = 0,
}: {
  teammate: CharacterKey
  /** The Agent whose page it is on */
  main: CharacterKey
  mindscape?: number
}) => (
  <TagContext.Provider value={{ src: teammate, dst: main, preset: 'preset0' }}>
    <TeammateDocuments teammate={teammate} mindscape={mindscape} />
  </TagContext.Provider>
)

// The hook reads the tags above, so it needs a component below them
function TeammateDocuments({
  teammate,
  mindscape,
}: {
  teammate: CharacterKey
  mindscape: number
}) {
  const { kitDocuments } = useTeammateBuffDisplayData({
    teammateKey: teammate,
    mindscape,
    sets: {},
    wengine: undefined,
  })
  return kitDocuments.map((document, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: fixed sheet order
    <DocumentDisplay key={index} document={document} />
  ))
}

/** The last section heading above `el` */
export const section = (view: RenderResult, el: Element) =>
  [...view.container.querySelectorAll('h4')]
    .filter(
      (heading) =>
        heading.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
    )
    .at(-1)?.textContent

/** The text of each row in a section */
export const sectionRows = (view: RenderResult, name: string) =>
  [...view.container.querySelectorAll('li')]
    .filter((row) => section(view, row) === name)
    .map((row) => row.textContent!.trim())

/** The text of each row titled `title`, without the title itself */
export const rowTexts = (view: RenderResult, title: string) =>
  view.queryAllByText(title).flatMap((el) => {
    const row = el.closest('li')
    return row ? row.textContent!.replace(title, '') : []
  })

/**
 * The section and percentage of each row titled `title`. Skips the same words in
 * the skill text.
 */
export const rows = (view: RenderResult, title: string) =>
  view.queryAllByText(title).flatMap((el) => {
    const row = el.closest('li')
    if (!row) return []
    return {
      section: section(view, el),
      value: Number(row.textContent!.match(/[\d.]+(?=%)/)?.[0]),
    }
  })

/** Matches a label whose in-game terms are wrapped in <strong> */
export const label = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text &&
  [...el.children].every((child) => child.textContent !== text)
