import { notEmpty, objKeyMap } from '@genshin-optimizer/common/util'
import type {
  CalcMeta,
  Calculator,
  Tag,
} from '@genshin-optimizer/game-opt/engine'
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
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  allDiscSetKeys,
  allDiscSlotKeys,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import type { DiscIds, ICachedCharacter, Team } from '@genshin-optimizer/zzz/db'
import {
  discStatsChanged,
  getTeamTarget,
  teamCharacterKeys,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacter,
  useDiscs,
  useStableTeamSlice,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import {
  candidateEquipmentEntries,
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  ownBuff,
  teamData,
  withMember,
  withPreset,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import type { ICharacter, IWengine } from '@genshin-optimizer/zzz/schema'
import type { ReactNode } from 'react'
import { useContext, useMemo, useState } from 'react'
import {
  agentCalculator,
  equippedEngines,
  memberEntries,
  type SquadMember,
  squadBangboos,
  squadInputs,
  squadSettings,
} from '../agentCalculator'
import { FullTagDisplay, StatSourceName, TagDisplay } from '../components'
import { formulaText } from '../formulaText'
import { type TeamEntries, TeamEntriesContext } from '../hooks/useSetupOwner'
import { nestedStats } from '../nestedStats'
import { readTeamSheets } from '../teamSheets'

const EMPTY_WENGINES: readonly WengineKey[] = []
const EMPTY_DISC_IDS: DiscIds = objKeyMap(allDiscSlotKeys, () => undefined)

/**
 * Calculates a squad with the given gear of one member.
 * @param character The Agent whose gear changes
 * @param team The setup that is used, which can be that of another Agent with
 * `character` in their squad. The other members have their own gear on.
 */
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
  const shared = useTeamInputs(character, team)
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

function useTeamInputs(agent: ICachedCharacter, team: Team): TeamEntries {
  const character = useStableValue(characterStats(agent))
  const teammates = useTeammates(team, character.key)
  const members = useStableTeamSlice(team, teamCharacterKeys)
  const squad = useStableTeamSlice(team, squadSettings)
  return useMemo(
    () => ({ character, members, teammates, squad }),
    [character, members, teammates, squad]
  )
}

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
  const gear = useGear(wengineId, discIds)
  const agent = useMemo(
    () => ({ character: shared.character, ...gear }),
    [shared.character, gear]
  )
  readSheets(
    shared.members,
    equippedEngines([agent, ...shared.teammates]),
    squadBangboos(shared.squad)
  )
  const calc = useMemo(
    () =>
      agentCalculator(squadInputs([agent, ...shared.teammates], shared.squad)),
    [agent, shared]
  )
  // ZZZ conditional labels depend on their selected value or Mindscape.
  // Buff discovery also needs the squad and gear, but never live field values.
  // biome-ignore lint/correctness/useExhaustiveDependencies: frame edits don't change this structure.
  const structure = useMemo(
    () => calc as Calculator,
    [shared.members, shared.teammates, shared.squad.bangboo?.key, agent]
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

/** The squad members other than `agent`, who can have any of the three slots. */
function useTeammates({ teammates }: Team, agent: CharacterKey) {
  const other = (slot: number) => {
    const key = teammates[slot]?.characterKey
    return key === agent ? undefined : key
  }
  const slot0 = useTeammate(other(0))
  const slot1 = useTeammate(other(1))
  const slot2 = useTeammate(other(2))
  return useMemo(
    () => [slot0, slot1, slot2].filter(notEmpty),
    [slot0, slot1, slot2]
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

function useTeammate(
  teammateKey: CharacterKey | undefined
): SquadMember | undefined {
  // Load teammate build so team-buff formulas can resolve with src = teammateKey.
  const character = useCharacter(teammateKey)
  const stats = useStableValue(character && characterStats(character))
  const gear = useGear(
    character?.equippedWengine,
    character?.equippedDiscs ?? EMPTY_DISC_IDS
  )
  return useMemo(() => stats && { character: stats, ...gear }, [stats, gear])
}

// Equipping, moving or locking gear replaces a record without changing any of
// the stats its calculator sees. Compare only those.
function characterStats({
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
}: ICharacter): ICharacter {
  return {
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
  }
}

const wengineStats = ({ key, level, modification, phase }: IWengine) => ({
  key,
  level,
  modification,
  phase,
})

function useStableValue<Value>(value: Value) {
  const key = JSON.stringify(value)
  // biome-ignore lint/correctness/useExhaustiveDependencies: the serialized value defines equality across records.
  return useMemo(() => value, [key])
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

function useGear(
  wengineId: string | undefined,
  discIds: DiscIds
): Omit<SquadMember, 'character'> {
  const equipped = useWengine(wengineId)
  const wengine = useStableValue(equipped && wengineStats(equipped))
  const discs = useDiscStats(discIds)
  return useMemo(
    () => ({ wengine, discs: Object.values(discs).filter(notEmpty) }),
    [wengine, discs]
  )
}

const previewConditionals = (team: Team) =>
  getTeamTarget(team).settings.conditionals

/**
 * Previews every Drive Disc set and the given W-Engines as if the Agent had them
 * equipped, in the squad of `team`. The other squad members keep their own gear.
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
  const teammates = useTeammates(team, character.key)
  readTeamSheets(members, [...wengineKeys, ...equippedEngines(teammates)])
  const calc = useMemo(
    () =>
      zzzCalculatorWithEntries([
        // Of several wearers of an effect that doesn't stack, the last one gives
        // it. Put the Agent there, so that a preview shows it even if a teammate
        // wears the same gear. This only rotates the squad, so that everyone
        // keeps the same previous and next member.
        ...teamData(
          [
            ...members.slice(members.indexOf(character.key) + 1),
            ...members.slice(0, members.indexOf(character.key) + 1),
          ],
          [character.key, ...teammates.map((mate) => mate.character.key)]
        ),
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
        ...teammates.flatMap(memberEntries),
        // Previews use fixed enemy values, not those of a squad.
        ownBuff.common.critMode.add('avg'),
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
