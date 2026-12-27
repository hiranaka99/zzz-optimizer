import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalsDisplay,
  ConditionalValuesContext,
  DocumentDisplay,
  FieldsDisplay,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  allBangbooKeys,
  allCharacterKeys,
  allDiscSetKeys,
  allWengineKeys,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine } from '@genshin-optimizer/zzz/db'
import { own } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider, Typography } from '@mui/material'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import sheetLabels from '../../localization/assets/locales/en/sheet.json'
import { BangbooSheetDisplay } from './bangboo/components/BangbooSheetDisplay'
import { AnomalyTiming } from './char/AnomalyTiming'
import { anomalyDocuments } from './char/anomalyDocuments'
import { CharMechanicsGroupedDisplay } from './char/charMechanicsDisplay'
import { DiscSheetDisplay } from './disc/components/DiscSheetDisplay'
import { calc } from './formulaTestUtils'
import { loadTeamSheets } from './teamSheets'
import { WengineSheetDisplay } from './wengine/components/WengineSheetDisplay'

const INVALID_DOM_NESTING_SELECTOR =
  'p p, p div, p ul, p ol, p h1, p h2, p h3, p h4, p h5, p h6, span p, button p, button div'

const PARAGRAPH_NESTING_SELECTOR =
  'p p, p div, p ul, p ol, p h1, p h2, p h3, p h4, p h5, p h6'

const addedNamespaces: string[] = []

function loadDirBundles(dir: string) {
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue
    const ns = file.slice(0, -'.json'.length)
    if (i18n.hasResourceBundle('en', ns)) continue
    addedNamespaces.push(ns)
    i18n.addResourceBundle(
      'en',
      ns,
      JSON.parse(readFileSync(join(dir, file), 'utf8')),
      true,
      true
    )
  }
}

function Providers({
  calculator,
  main = 'Ellen',
  children,
}: {
  calculator: Calculator
  main?: string
  children: ReactNode
}) {
  return (
    <ThemeProvider theme={theme}>
      <CalcContext.Provider value={calculator}>
        <TagContext.Provider value={{ src: main, dst: main }}>
          <SetConditionalContext.Provider value={vi.fn()}>
            <ConditionalValuesContext.Provider value={[]}>
              {children}
            </ConditionalValuesContext.Provider>
          </SetConditionalContext.Provider>
        </TagContext.Provider>
      </CalcContext.Provider>
    </ThemeProvider>
  )
}

describe('Conditional and sheet DOM nesting (#814)', () => {
  beforeAll(async () => {
    i18n.addResourceBundle('en', 'sheet', sheetLabels, true, true)
    loadDirBundles(join(__dirname, '../../localization/assets/locales/en'))
    loadDirBundles(join(__dirname, '../../dm-localization/assets/locales/en'))
    await loadTeamSheets(allCharacterKeys, allWengineKeys, allBangbooKeys)
  }, 60_000)

  afterAll(() => {
    for (const ns of addedNamespaces.splice(0)) {
      i18n.removeResourceBundle('en', ns)
    }
  })

  const captureErrors = () =>
    vi.spyOn(console, 'error').mockImplementation(() => {})
  let errorSpy: ReturnType<typeof captureErrors>
  beforeEach(() => {
    errorSpy = captureErrors()
  })
  afterEach(() => {
    errorSpy.mockRestore()
  })

  function issuesOf(
    container: Element,
    selector = INVALID_DOM_NESTING_SELECTOR
  ) {
    const errors = errorSpy.mock.calls.map((args) => args.map(String).join(' '))
    errorSpy.mockClear()
    const nested = [...container.querySelectorAll(selector)].map(
      (el) =>
        `${el.parentElement?.tagName.toLowerCase()} > ${el.tagName.toLowerCase()}: "${(el.textContent ?? '').trim().slice(0, 80)}"`
    )
    return [...errors, ...nested]
  }

  it('does not produce DOM nesting errors for slider conditionals or fields with paragraph labels', () => {
    const calculator = calc('Ellen', {}) as Calculator
    const { container } = render(
      <Providers calculator={calculator}>
        <ConditionalsDisplay
          conditional={{
            metadata: {
              type: 'num',
              sheet: 'test',
              name: 'slider',
              int_only: true,
              min: 0,
              max: 5,
            },
            label: <Typography>Paragraph label</Typography>,
            badge: <Typography>Paragraph badge</Typography>,
          }}
        />
        <FieldsDisplay
          fields={[
            {
              title: <Typography>Text field title</Typography>,
              fieldValue: <Typography>Text field value</Typography>,
            },
            {
              title: <Typography>Tag field title</Typography>,
              fieldRef: own.final.atk.tag,
            },
          ]}
        />
      </Providers>
    )
    expect(issuesOf(container, PARAGRAPH_NESTING_SELECTOR)).toEqual([])
  })

  it('does not nest paragraphs when a LinkedTooltip renders multi-paragraph descriptions', async () => {
    i18n.addResourceBundle(
      'en',
      'test_tooltip',
      {
        text: '<tooltip ns=tooltips_gen baseKey18=1000009>Top Hat Companion</tooltip>',
      },
      true,
      true
    )
    try {
      render(
        <ThemeProvider theme={theme}>
          <Translate ns="test_tooltip" key18="text" />
        </ThemeProvider>
      )
      fireEvent.mouseOver(screen.getByText('Top Hat Companion'))
      const tooltip = await screen.findByRole('tooltip')
      expect(issuesOf(tooltip, PARAGRAPH_NESTING_SELECTOR)).toEqual([])
    } finally {
      i18n.removeResourceBundle('en', 'test_tooltip')
    }
  })

  it('renders every character sheet without React DOM nesting errors or invalid nesting', () => {
    const issues: string[] = []
    for (const charKey of allCharacterKeys) {
      const calculator = calc(charKey, {
        mindscape: 6,
        potential: 6,
      }) as Calculator
      const { container, unmount } = render(
        <Providers calculator={calculator} main={charKey}>
          <CharMechanicsGroupedDisplay charKey={charKey} />
        </Providers>
      )
      if (charKey === 'Ellen') {
        const sliders = screen.getAllByRole('slider', { name: 'Deals Ice DMG' })
        expect(sliders).toHaveLength(2)
        for (const slider of sliders) {
          const labelEl = document.getElementById(
            slider.getAttribute('aria-labelledby')!
          )
          expect(labelEl?.querySelector('p')).toBeNull()
        }
      }
      issues.push(...issuesOf(container).map((issue) => `${charKey}: ${issue}`))
      unmount()
    }
    expect(issues).toEqual([])
  }, 60_000)

  it('renders every W-Engine, Drive Disc, Bangboo, and Anomaly sheet without DOM nesting errors', () => {
    const issues: string[] = []
    const calculator = calc('Ellen', {
      mindscape: 6,
      potential: 6,
    }) as Calculator
    function check(name: string, children: ReactNode) {
      const { container, unmount } = render(
        <Providers calculator={calculator}>{children}</Providers>
      )
      issues.push(...issuesOf(container).map((issue) => `${name}: ${issue}`))
      unmount()
    }
    for (const key of allWengineKeys)
      check(key, <WengineSheetDisplay wengine={initialWengine(key)} />)
    for (const key of allDiscSetKeys)
      check(key, <DiscSheetDisplay setKey={key} />)
    for (const key of allBangbooKeys)
      check(
        key,
        <BangbooSheetDisplay
          bangboo={{
            key,
            level: 60,
            activeSkill: 5,
            additionalAbility: 5,
            conditionals: [],
          }}
          members={['Ellen']}
          setConditional={vi.fn()}
        />
      )
    check(
      'Anomaly',
      <>
        {anomalyDocuments.map((doc, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static list
          <DocumentDisplay key={i} document={doc} />
        ))}
        <AnomalyTiming />
      </>
    )
    expect(issues).toEqual([])
  }, 60_000)
})
