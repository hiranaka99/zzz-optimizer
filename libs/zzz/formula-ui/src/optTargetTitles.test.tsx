import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  elementalData,
  isWengineKey,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import {
  type FormulaCatalogEntry,
  type FormulaSheet,
  formulaCatalog,
  isGenericDmgInstName,
  isMember,
  STAT_SHEET,
  toTag,
} from '@genshin-optimizer/zzz/formula'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { render, waitFor } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import burniceLabels from '../../localization/assets/locales/en/char_Burnice.json'
import evelynLabels from '../../localization/assets/locales/en/char_Evelyn.json'
import yuzuhaLabels from '../../localization/assets/locales/en/char_Yuzuha.json'
import { damageTypeKeysMap } from './char/util'
import { qtMap } from './components/qtMap'
import { TagTitle } from './components/TagTitle'
import { dimLabel } from './dimLabels'
import { addSourceNames } from './formulaTestNames.mjs'
import {
  OptTargetSelectedLabel,
  useTargetOptionLabel,
} from './optTargetDisplay'
import { loadTeamSheets } from './teamSheets'

type Titles = Record<'picker' | 'selected' | 'tag', string[]>

beforeAll(async () => {
  addSourceNames()
  // Any Agent can list Sunna's Cat's Gaze, which needs her in the squad
  await loadTeamSheets(['Sunna'], [])
})

/** What the target picker, the selected target and the tag title call a hit */
function HitTitles({ sheet, name, dims }: FormulaCatalogEntry) {
  const pickerLabel = useTargetOptionLabel(sheet as CharacterKey)
  return Object.keys(dims).map((dim) => {
    const ref = { sheet, name, dim }
    return (
      <div key={dim} data-target={`${name}:${dim}`}>
        <div>{pickerLabel(ref)}</div>
        <div>
          <OptTargetSelectedLabel formulaRef={ref} inline />
        </div>
        <div>
          <TagTitle tag={toTag(ref)!} />
        </div>
      </div>
    )
  })
}

/** The separate texts of an element, such as a hit's name and its damage type */
function texts(element: Element) {
  const nodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const found: string[] = []
  while (nodes.nextNode()) {
    const text = nodes.currentNode.textContent?.trim()
    if (text) found.push(text)
  }
  return found
}

/** The titles of everything a sheet lists, by `<name>:<dim>` and surface */
async function listedTitles(
  sheet: FormulaSheet
): Promise<Record<string, Titles>> {
  await loadTeamSheets(
    isMember(sheet) ? [sheet] : [],
    isWengineKey(sheet) ? [sheet] : []
  )
  const { container } = render(
    <ThemeProvider theme={theme}>
      {Object.values(formulaCatalog[sheet]!).map((entry) => (
        <HitTitles key={entry.name} {...entry} />
      ))}
    </ThemeProvider>
  )
  // The first render waits for the translations
  await waitFor(() => expect(container.childElementCount).toBeGreaterThan(0))
  return Object.fromEntries(
    [...container.querySelectorAll<HTMLElement>('[data-target]')].map((row) => {
      const [picker, selected, tag] = [...row.children].map(texts)
      return [row.dataset['target'], { picker, selected, tag }]
    })
  )
}

describe('custom hits with a skill type', () => {
  it.each([
    [
      'Evelyn',
      { 'm6_follow_up_dmg_:standardDmg': evelynLabels.m6_follow_up_dmg },
    ],
    [
      'Burnice',
      {
        'core_afterburn_dmg:standardDmg': burniceLabels.core_afterburn_dmg,
        'core_afterburn_anomBuildup:anomBuildup':
          burniceLabels.core_afterburn_anomBuildup,
        'm6_additional_afterburn_dmg:standardDmg':
          burniceLabels.m6_additional_afterburn_dmg,
      },
    ],
    ['Yuzuha', { 'm6_dmg:standardDmg': yuzuhaLabels.m6_dmg }],
  ] as const)('shows the titles of %s’s sheet', async (key, expected) => {
    const titles = await listedTitles(key)
    for (const [target, title] of Object.entries(expected))
      expect(titles[target], target).toEqual({
        picker: [title],
        selected: [title],
        tag: [title],
      })
  })
})

describe('hits that are one of several', () => {
  it('says that Zhu Yuan’s Mindscape 6 target is one of four bullets', async () => {
    const title = 'Ether Buckshot DMG (1 of 4 Bullets)'
    const titles = await listedTitles('ZhuYuan')
    expect(titles['m6_ether_afterglow:standardDmg']).toEqual({
      picker: [title],
      selected: [title],
      tag: [title],
    })
  })
})

describe('buffs that are targets', () => {
  it('says that Lucia’s Sheer Force target is the one from Darkbreaker', async () => {
    const title = 'Darkbreaker Sheer Force'
    const titles = await listedTitles('Lucia')
    expect(titles['exSpecial_sheerForce:sheerForce']).toEqual({
      picker: [title],
      selected: [title],
      tag: [title],
    })
  })
})

// A title without a translation falls back to a key (`m6_dmg`, `heal`,
// `BasicAttackTurboVolt`) or to the number of the hit
const internalKey = /_|^[a-z]\S*$|[a-z][A-Z]|^\d+$/

/** Titles that fit any hit, heal or shield, so they don't say which one it is */
const vagueTitle =
  /^((\w+ )?(Elemental|Additional) )?DMG$|^(Healing|HP Recovery|Shield|Shield Strength|Healing Over Time|3rd-Hit Healing)$/

const statNames = new Set([
  ...Object.values(statKeyTextMap),
  // What a hit's Daze and Anomaly Buildup are called without a title
  ...['dazeBuildup', 'anomBuildup'].map(dimLabel),
])
/** Every Agent's own amount of buildup, with no effect to name */
const genericBuildup = 'anomalyBuildupInst'
const statQualifier = new RegExp(
  `^(${Object.values({ ...elementalData, ...damageTypeKeysMap, ...qtMap }).join('|')}) `
)

/** Whether a title is only a stat, such as `Sheer Force` or `Fire Basic ATK` */
function isStatName(title: string): boolean {
  if (statNames.has(title)) return true
  const unqualified = title.replace(statQualifier, '')
  return unqualified !== title && isStatName(unqualified)
}

/** The targets with a title, on any surface, that `isBad` rejects */
function targetsTitled(
  titles: Record<string, Titles>,
  isBad: (texts: string[], name: string) => boolean
) {
  return Object.fromEntries(
    Object.entries(titles).filter(([target, bySurface]) =>
      Object.values(bySurface).some((title) =>
        isBad(title, target.split(':')[0])
      )
    )
  )
}

describe('titles of the listed formulas', () => {
  it.each(
    (Object.keys(formulaCatalog) as FormulaSheet[]).filter(
      // The stat targets are the Agent's own stats
      (sheet) => sheet !== STAT_SHEET
    )
  )('say which effect gives a stat for %s', async (sheet) => {
    const titles = await listedTitles(sheet)
    const statOnly = targetsTitled(
      titles,
      (title, name) => name !== genericBuildup && isStatName(title.join(' '))
    )
    expect(statOnly).toEqual({})
  })

  it.each(Object.keys(formulaCatalog) as FormulaSheet[])(
    'say which hit, heal or shield is meant for %s',
    async (sheet) => {
      const titles = await listedTitles(sheet)
      const vague = targetsTitled(
        titles,
        (title, name) =>
          // Every Agent's generic DMG has no hit to name
          !isGenericDmgInstName(name) && vagueTitle.test(title.join(' '))
      )
      expect(vague).toEqual({})
    }
  )

  it.each(Object.keys(formulaCatalog) as FormulaSheet[])(
    'never shows an internal key for %s',
    async (sheet) => {
      const titles = await listedTitles(sheet)
      expect(Object.keys(titles).length).toBeGreaterThan(0)
      const unreadable = targetsTitled(
        titles,
        (title) => !title.length || title.some((text) => internalKey.test(text))
      )
      expect(unreadable).toEqual({})
    }
  )
})
