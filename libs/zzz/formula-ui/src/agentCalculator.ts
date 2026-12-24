import { notEmpty, toDecimal } from '@genshin-optimizer/common/util'
import type { Read } from '@genshin-optimizer/game-opt/engine'
import { presets } from '@genshin-optimizer/game-opt/engine'
import { constant } from '@genshin-optimizer/pando/engine'
import {
  allDiscSlotKeys,
  type CharacterKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import type { Team, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  getTeamFrame0,
  initialTeam,
  teamCharacterKeys,
} from '@genshin-optimizer/zzz/db'
import type {
  Calculator,
  FormulaRef,
  Tag,
  TagMapNodeEntries,
} from '@genshin-optimizer/zzz/formula'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  discsToTagMapNodeEntries,
  enemy,
  loadedSheetEntries,
  loadFormulaSheets,
  lookupFormulaRef,
  moveCombinedAbloomTarget,
  ownBuff,
  recommendedTarget,
  sameFormula,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
  withPreset,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import type { ICharacter, IDisc, IWengine } from '@genshin-optimizer/zzz/zood'
import {
  type CatalogJoinedRow,
  dimReadForDisplay,
  liveCatalogRows,
} from './catalogListing'

// Lower layer: plain values, which don't have to be saved anywhere

/** An Agent and the gear they wear */
export type SquadMember = {
  character: ICharacter
  wengine?: Pick<IWengine, 'key' | 'level' | 'modification' | 'phase'>
  discs: IDisc[]
}

/** The settings of a squad that its calculator reads */
export type SquadSettings = ReturnType<typeof squadSettings>

export type CalculatorInputs = {
  /** The Agent that the squad is for */
  agent: SquadMember
  /** The other squad members in the roster, in squad order */
  teammates: readonly SquadMember[]
  squad: SquadSettings
}

/** Leaves out what doesn't change the calculator, such as the target. */
export function squadSettings(team: Team) {
  const frames = team.frames.length ? team.frames : [getTeamFrame0(team)]
  return {
    /** The squad, with the Agent it is for first */
    members: teamCharacterKeys(team),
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

/** The W-Engines that squad members wear */
export function equippedEngines(members: readonly SquadMember[]): WengineKey[] {
  return members.flatMap(({ wengine }) => (wengine ? [wengine.key] : []))
}

export function memberEntries({
  character,
  wengine,
  discs,
}: SquadMember): TagMapNodeEntries {
  return withMember(
    character.key,
    ...charTagMapNodeEntries(character),
    ...wengineTagMapNodeEntries(wengine),
    ...discsToTagMapNodeEntries(discs)
  )
}

/**
 * Loads the formula sheets that `agentCalculator` needs.
 * @returns undefined if all of them are loaded
 */
export function loadCalculatorSheets({
  agent,
  teammates,
  squad,
}: CalculatorInputs): Promise<unknown> | undefined {
  return loadFormulaSheets(
    squad.members,
    equippedEngines([agent, ...teammates])
  )
}

/**
 * The calculator of an Agent in their squad. Tag it with `agentTag` to read the
 * Agent's own stats and hits.
 * @throws if a sheet isn't loaded, see `loadCalculatorSheets`
 */
export function agentCalculator({
  agent,
  teammates,
  squad,
}: CalculatorInputs): Calculator {
  const missing = [
    ...squad.members,
    ...equippedEngines([agent, ...teammates]),
  ].filter((key) => !loadedSheetEntries(key))
  if (missing.length)
    throw new Error(`Formula sheets not loaded: ${missing.join(', ')}`)
  // The order of the entries decides the order of summation.
  return zzzCalculatorWithEntries([
    ...teamData(squad.members),
    ...memberEntries(agent),
    ...teammates.flatMap(memberEntries),
    enemy.common.def.add(squad.enemyDef),
    enemy.common.stun_.add(squad.enemyStunMultiplier / 100),
    enemy.common.unstun_.add(1),
    ...squad.frames.flatMap((frame, index) =>
      frameEntries(frame, presets[index] ?? 'preset0', agent.character.key)
    ),
  ])
}

function frameEntries(
  frame: SquadSettings['frames'][number],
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

/** Reads an Agent's own numbers from their calculator */
export const agentTag = (key: CharacterKey) =>
  ({ src: key, dst: key, preset: 'preset0' }) as const satisfies Tag

/**
 * An Agent's target: the chosen one, otherwise the recommended one. It has a
 * `tag` and a `calcRead` only while it is active, so while the build lists it.
 * @param chosen The saved target, after `moveCombinedAbloomTarget`
 * @param rows What the Agent's build lists, from `liveCatalogRows`
 */
export function resolveOptTarget(
  key: CharacterKey,
  chosen: FormulaRef | undefined,
  rows: CatalogJoinedRow[]
) {
  const looked = lookupFormulaRef(chosen ?? recommendedTarget(key))
  const row = looked && rows.find(({ entry }) => sameFormula(entry, looked.ref))
  const live = row && dimReadForDisplay(row, looked.ref.dim, looked.ref)
  return {
    ref: looked?.ref,
    /** The player hasn't chosen a target, so this is the recommended one */
    recommended: !chosen,
    tag: live?.tag,
    entry: looked?.entry,
    calcRead: live?.read,
    dims: row ? [...row.reads.keys()] : [],
    reads: row?.reads,
  }
}

export type ResolvedOptTarget = ReturnType<typeof resolveOptTarget>

/** The value of a target or another listed formula for an Agent's build */
export const agentValue = (
  calc: Calculator,
  key: CharacterKey,
  read: Read<Tag>
): number => calc.withTag(agentTag(key)).compute(read).val

export type AgentSetup = CalculatorInputs & {
  /** The target the player chose, if any */
  savedTarget: FormulaRef | undefined
}

export type AgentCalculation = {
  /** Tagged with `agentTag` */
  calc: Calculator
  target: ResolvedOptTarget
  /** undefined if the target is inactive */
  value: number | undefined
}

/**
 * The calculator, target and target value of an Agent.
 * @throws if a sheet isn't loaded, see `loadCalculatorSheets`
 */
export function calculateSetup(setup: AgentSetup): AgentCalculation {
  const { key } = setup.agent.character
  const calc = agentCalculator(setup).withTag(agentTag(key))
  const target = resolveOptTarget(
    key,
    moveCombinedAbloomTarget(setup.savedTarget, calc, setup.squad.members),
    liveCatalogRows(key, calc)
  )
  const { calcRead } = target
  return { calc, target, value: calcRead && agentValue(calc, key, calcRead) }
}

// Upper layer: the same for the values in the database, which it never changes

/**
 * What the database has for an Agent: their equipped build, squad and target.
 * An Agent without a saved squad gets the default one.
 * @returns undefined if the Agent isn't in the roster
 * @throws if saved squads haven't been checked yet. In the interface, render
 * inside `ValidatedTeams`.
 */
export function readAgentSetup(
  database: ZzzDatabase,
  key: CharacterKey
): AgentSetup | undefined {
  if (database.needsFormulaValidation)
    throw new Error('Saved squads need ValidatedTeams before a calculation')
  const agent = readMember(database, key)
  if (!agent) return undefined
  const team = database.teams.get(key) ?? initialTeam(key)
  const squad = squadSettings(team)
  return {
    agent,
    teammates: squad.members
      .filter((member) => member !== key)
      .map((member) => readMember(database, member))
      .filter(notEmpty),
    squad,
    savedTarget: getTeamFrame0(team).ref,
  }
}

function readMember(
  { chars, discs, wengines }: ZzzDatabase,
  key: CharacterKey
): SquadMember | undefined {
  const character = chars.get(key)
  return (
    character && {
      character,
      wengine: wengines.get(character.equippedWengine),
      discs: allDiscSlotKeys
        .map((slot) => discs.get(character.equippedDiscs[slot]))
        .filter(notEmpty),
    }
  )
}

/**
 * Loads what an Agent and their squad need, then calculates their equipped
 * build as it is in the database at that point.
 * @returns undefined if the Agent isn't in the roster
 */
export async function calculateAgent(
  database: ZzzDatabase,
  key: CharacterKey
): Promise<AgentCalculation | undefined> {
  // The squad or its gear can change during a load.
  for (;;) {
    const setup = readAgentSetup(database, key)
    const pending = setup && loadCalculatorSheets(setup)
    if (!pending) return setup && calculateSetup(setup)
    await pending
  }
}
