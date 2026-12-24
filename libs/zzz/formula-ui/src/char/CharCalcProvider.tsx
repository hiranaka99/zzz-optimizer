import { notEmpty, objKeyMap, toDecimal } from '@genshin-optimizer/common/util'
import type {
  CalcMeta,
  Calculator,
  Tag,
} from '@genshin-optimizer/game-opt/engine'
import { presets } from '@genshin-optimizer/game-opt/engine'
import { CalcContext } from '@genshin-optimizer/game-opt/formula-ui'
import type {
  FormulaText,
  FormulaTextFunc,
  FullTagDisplayComponent,
  TagDisplayComponent,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  ConditionalValuesContext,
  FormulaTextCacheContext,
  FormulaTextContext,
  FullTagDisplayContext,
  NestedStatsContext,
  SheetStructureContext,
  StatSourceNameContext,
  TagDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CalcResult } from '@genshin-optimizer/pando/engine'
import { constant } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  allDiscSetKeys,
  allDiscSlotKeys,
  isWengineKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import type { DiscIds, ICachedCharacter, Team } from '@genshin-optimizer/zzz/db'
import {
  discStatsChanged,
  getTeamFrame0,
  teamCharacterKeys,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacter,
  useDiscs,
  useStableTeamSlice,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import type { TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  candidateEquipmentEntries,
  charTagMapNodeEntries,
  conditionalEntries,
  discsToTagMapNodeEntries,
  enemy,
  own,
  ownBuff,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
  withPreset,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { createContext, useContext, useMemo, useState } from 'react'
import { FullTagDisplay, StatSourceName, TagDisplay } from '../components'
import { formulaText } from '../formulaText'
import { nestedStats } from '../nestedStats'
import { readTeamSheets } from '../teamSheets'

const EMPTY_WENGINES: readonly WengineKey[] = []
const EMPTY_ENTRIES: TagMapNodeEntries = []
const EMPTY_DISC_IDS: DiscIds = objKeyMap(allDiscSlotKeys, () => undefined)

export function CharCalcProvider({
  character,
  team,
  readSheets,
  wengineId,
  discIds,
  children,
}: {
  character: ICachedCharacter
  team: Team
  readSheets?: typeof readTeamSheets
  wengineId?: string
  discIds: DiscIds
  children: ReactNode
}) {
  const shared = useTeamEntries(character, team)
  return (
    <TeamEntriesContext.Provider value={shared}>
      <BuildCalcProvider
        discIds={discIds}
        wengineId={wengineId}
        readSheets={readSheets}
      >
        {children}
      </BuildCalcProvider>
    </TeamEntriesContext.Provider>
  )
}

// Keep the original entry order. Only the main Agent's equipment differs
// between the equipped calculation and each expanded build.
function useTeamEntries(character: ICachedCharacter, team: Team) {
  const {
    key,
    level,
    promotion,
    basic,
    dodge,
    special,
    chain,
    assist,
    core,
    mindscape,
    potential,
  } = character
  const base = useMemo(
    () =>
      withMember(
        key,
        ...charTagMapNodeEntries({
          key,
          level,
          promotion,
          basic,
          dodge,
          special,
          chain,
          assist,
          core,
          mindscape,
          potential,
        })
      ),
    [
      key,
      level,
      promotion,
      basic,
      dodge,
      special,
      chain,
      assist,
      core,
      mindscape,
      potential,
    ]
  )
  const teammates = useFullTeammateMemberEntries(team, key)
  const members = useStableTeamSlice(team, teamCharacterKeys)
  const topology = useMemo(() => teamData(members), [members])
  const inputs = useStableTeamSlice(team, calculatorInputs)
  return useMemo(
    () => ({
      key,
      members,
      base,
      teammates,
      before: [...topology, ...base],
      after: [
        ...teammates,
        ...enemyStatEntries(inputs),
        ...inputs.frames.flatMap((frame, index) =>
          presetFrameEntries(frame, presets[index] ?? 'preset0', key)
        ),
      ],
      teammateEngines: equippedEngines(teammates),
    }),
    [key, members, topology, base, teammates, inputs]
  )
}

function equippedEngines(entries: TagMapNodeEntries): WengineKey[] {
  return entries.flatMap(({ tag }) =>
    tag.q === 'count' && isWengineKey(tag.sheet) ? [tag.sheet] : []
  )
}

export const TeamEntriesContext = createContext<ReturnType<
  typeof useTeamEntries
> | null>(null)

export function BuildCalcProvider({
  discIds,
  wengineId,
  readSheets = readTeamSheets,
  children,
}: {
  discIds: DiscIds
  wengineId?: string
  readSheets?: typeof readTeamSheets
  children: ReactNode
}) {
  const shared = useContext(TeamEntriesContext)!
  const { wengineKey, wengineTagEntries, discTagEntries } =
    useEquipmentTagEntries(wengineId, discIds)
  const wengineKeys = useMemo(
    () =>
      wengineKey
        ? [wengineKey, ...shared.teammateEngines]
        : shared.teammateEngines,
    [wengineKey, shared.teammateEngines]
  )
  readSheets(shared.members, wengineKeys)
  const calc = useMemo(
    () =>
      zzzCalculatorWithEntries([
        ...shared.before,
        ...withMember(shared.key, ...wengineTagEntries, ...discTagEntries),
        ...shared.after,
      ]),
    [shared, wengineTagEntries, discTagEntries]
  )
  // ZZZ conditional labels depend on their selected value or Mindscape.
  // Buff discovery also needs the squad and gear, but never live field values.
  // biome-ignore lint/correctness/useExhaustiveDependencies: frame edits don't change this structure.
  const structure = useMemo(
    () => calc as Calculator,
    [
      shared.members,
      shared.base,
      shared.teammates,
      wengineTagEntries,
      discTagEntries,
    ]
  )
  // New map per calc so formula tooltips do not reuse stale nodes after gear/opt changes.
  const formulaTextCache = useMemo(() => calc && new Map(), [calc])

  return (
    <ZzzSheetUiProviders formulaTextCache={formulaTextCache}>
      <SheetStructureContext.Provider value={structure}>
        <CalcContext.Provider value={calc as Calculator}>
          {children}
        </CalcContext.Provider>
      </SheetStructureContext.Provider>
    </ZzzSheetUiProviders>
  )
}

function calculatorInputs(team: Team) {
  const frames = team.frames.length ? team.frames : [getTeamFrame0(team)]
  return {
    enemyLvl: team.enemyLvl,
    enemyDef: team.enemyDef,
    enemyStunMultiplier: team.enemyStunMultiplier,
    frames: frames.map(
      ({ critMode, conditionals, bonusStats, enemyStats }) => ({
        critMode,
        conditionals,
        bonusStats,
        enemyStats,
      })
    ),
  }
}

type CalculatorInputs = ReturnType<typeof calculatorInputs>

function enemyStatEntries(team: CalculatorInputs): TagMapNodeEntries {
  return [
    enemy.common.lvl.add(team.enemyLvl),
    enemy.common.def.add(team.enemyDef),
    enemy.common.stun_.add(team.enemyStunMultiplier / 100),
    enemy.common.unstun_.add(1),
  ]
}

function presetFrameEntries(
  frame: CalculatorInputs['frames'][number],
  preset: (typeof presets)[number],
  characterKey: CharacterKey
): TagMapNodeEntries {
  return [
    ...withPreset(preset, ownBuff.common.critMode.add(frame.critMode)),
    ...frame.conditionals.flatMap(({ sheet, src, dst, condKey, condValue }) =>
      withPreset(
        preset,
        conditionalEntries(sheet, src, dst)(condKey, condValue)
      )
    ),
    ...frame.bonusStats
      .filter(({ disabled }) => !disabled)
      .flatMap(({ tag, value }) =>
        withPreset(preset, {
          // bonusStats apply to own*; needs { src: key, dst: never }.
          tag: { ...tag, src: characterKey, sheet: 'agg', et: 'own' },
          value: constant(toDecimal(value, tag.q ?? '')),
        })
      ),
    ...frame.enemyStats.flatMap(({ tag, value }) =>
      withPreset(preset, {
        tag: { ...tag, qt: 'common', et: 'enemy', sheet: 'agg' },
        value: constant(toDecimal(value, tag.q ?? '')),
      })
    ),
  ]
}

function useFullTeammateMemberEntries(
  team: Team,
  mainCharacterKey: CharacterKey
) {
  // Optimize page teammate slots are indexed 1 and 2 in team.teammates.
  const slot1Entries = useTeammateMemberEntries(
    team.teammates[1]?.characterKey,
    mainCharacterKey
  )
  const slot2Entries = useTeammateMemberEntries(
    team.teammates[2]?.characterKey,
    mainCharacterKey
  )
  return useMemo(
    () => [...slot1Entries, ...slot2Entries],
    [slot1Entries, slot2Entries]
  )
}

/** How ZZZ prints tags, formulas and their sources in the shared sheet UI. */
export function ZzzSheetUiProviders({
  children,
  formulaTextCache,
}: {
  children: ReactNode
  formulaTextCache: Map<CalcResult<number, CalcMeta<Tag, never>>, FormulaText>
}) {
  return (
    <FormulaTextCacheContext.Provider value={formulaTextCache}>
      <FormulaTextContext.Provider value={formulaText as FormulaTextFunc}>
        <TagDisplayContext.Provider value={TagDisplay as TagDisplayComponent}>
          <FullTagDisplayContext.Provider
            value={FullTagDisplay as FullTagDisplayComponent}
          >
            <StatSourceNameContext.Provider value={StatSourceName}>
              <NestedStatsContext.Provider value={nestedStats}>
                {children}
              </NestedStatsContext.Provider>
            </StatSourceNameContext.Provider>
          </FullTagDisplayContext.Provider>
        </TagDisplayContext.Provider>
      </FormulaTextContext.Provider>
    </FormulaTextCacheContext.Provider>
  )
}

function useTeammateMemberEntries(
  teammateKey: CharacterKey | undefined,
  mainCharacterKey: CharacterKey
) {
  // Load teammate build so team-buff formulas can resolve with src = teammateKey.
  const character = useCharacter(teammateKey)
  const { wengineTagEntries, discTagEntries } = useEquipmentTagEntries(
    character?.equippedWengine,
    character?.equippedDiscs ?? EMPTY_DISC_IDS
  )
  return useMemo(() => {
    if (!character || !teammateKey || teammateKey === mainCharacterKey)
      return EMPTY_ENTRIES
    return memberAndEquipmentEntries(
      character,
      wengineTagEntries,
      discTagEntries
    )
  }, [
    character,
    teammateKey,
    mainCharacterKey,
    wengineTagEntries,
    discTagEntries,
  ])
}

// A disc shared by several builds can move or be locked without changing
// any of the stats its calculator sees. Always subscribe to the current IDs.
function useDiscStats(discIds: DiscIds) {
  const discs = useDiscs(discIds)
  const [previous, setPrevious] = useState(discs)
  if (
    previous === discs ||
    allDiscSlotKeys.every((slot) => {
      const old = previous[slot]
      const next = discs[slot]
      return old === next || (old && next && !discStatsChanged(old, next))
    })
  )
    return previous
  setPrevious(discs)
  return discs
}

function useEquipmentTagEntries(
  wengineId: string | undefined,
  discIds: DiscIds
) {
  const { key, level, modification, phase } = useWengine(wengineId) ?? {}
  const discs = useDiscStats(discIds)
  const wengineTagEntries = useMemo(
    () =>
      key &&
      level !== undefined &&
      modification !== undefined &&
      phase !== undefined
        ? wengineTagMapNodeEntries({ key, level, modification, phase })
        : EMPTY_ENTRIES,
    [key, level, modification, phase]
  )
  const discTagEntries = useMemo(
    () => discsToTagMapNodeEntries(Object.values(discs).filter(notEmpty)),
    [discs]
  )
  return { wengineKey: key, wengineTagEntries, discTagEntries }
}

function memberAndEquipmentEntries(
  character: ICachedCharacter,
  wengineTagEntries: TagMapNodeEntries,
  discTagEntries: TagMapNodeEntries
): TagMapNodeEntries {
  return withMember(
    character.key,
    ...charTagMapNodeEntries(character),
    ...wengineTagEntries,
    ...discTagEntries
  )
}

const previewConditionals = (team: Team) => getTeamFrame0(team).conditionals

/**
 * Previews every Drive Disc set and the given W-Engines as if the Agent had them
 * equipped, in their squad. The other squad members keep their own gear.
 */
export function CharCalcMockCountProvider({
  character,
  team,
  wengineKeys = EMPTY_WENGINES,
  children,
}: {
  character: ICachedCharacter
  team: Team
  wengineKeys?: readonly WengineKey[]
  children: ReactNode
}) {
  const members = useStableTeamSlice(team, teamCharacterKeys)
  const conditionals = useStableTeamSlice(team, previewConditionals)
  const teammates = useFullTeammateMemberEntries(team, character.key)
  readTeamSheets(members, [...wengineKeys, ...equippedEngines(teammates)])
  const calc = useMemo(
    () =>
      zzzCalculatorWithEntries([
        // Of several wearers of an effect that doesn't stack, the last one gives
        // it. Put the Agent there, so that a preview shows it even if a teammate
        // wears the same gear. The Agent is always first in a team, so this only
        // rotates it, and everyone keeps the same previous and next member.
        ...teamData([
          ...members.filter((key) => key !== character.key),
          character.key,
        ]),
        // Add actual member data
        ...withMember(
          character.key,
          ...charTagMapNodeEntries(character),
          ...candidateEquipmentEntries(),
          ...allDiscSetKeys.map((key) => own.common.count.sheet(key).add(4)),
          // mock wengine
          own.wengine.lvl.add(60),
          own.wengine.modification.add(5),
          own.wengine.phase.add(1),
          ...wengineKeys.map((key) => own.common.count.sheet(key).add(1))
        ),
        ...teammates,
        // TODO: Get enemy values from db
        ownBuff.common.critMode.add('avg'),
        enemy.common.lvl.add(100),
        enemy.common.def.add(900),
        enemy.common.stun_.add(1.5),
        enemy.common.unstun_.add(1),
        ...conditionals.flatMap(({ sheet, src, dst, condKey, condValue }) =>
          withPreset(
            'preset0',
            conditionalEntries(sheet, src, dst)(condKey, condValue)
          )
        ),
      ]),
    [character, members, conditionals, teammates, wengineKeys]
  )

  // A sheet lists the saved settings of every wearer. Leave out the teammates',
  // whose own gear isn't previewed.
  const ownConditionals = useMemo(
    () => conditionals.filter(({ src }) => src === character.key),
    [conditionals, character.key]
  )
  const formulaTextCache = useMemo(() => calc && new Map(), [calc])

  return (
    <ZzzSheetUiProviders formulaTextCache={formulaTextCache}>
      <SheetStructureContext.Provider value={null}>
        <CalcContext.Provider value={calc as Calculator}>
          <ConditionalValuesContext.Provider value={ownConditionals}>
            {children}
          </ConditionalValuesContext.Provider>
        </CalcContext.Provider>
      </SheetStructureContext.Provider>
    </ZzzSheetUiProviders>
  )
}
