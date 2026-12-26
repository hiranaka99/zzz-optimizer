import { notEmpty, toDecimal } from '@genshin-optimizer/common/util'
import type { Preset, Read } from '@genshin-optimizer/game-opt/engine'
import { constant } from '@genshin-optimizer/pando/engine'
import {
  allDiscSlotKeys,
  type BangbooKey,
  type CharacterKey,
  type DiscSubStatKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import type {
  BangbooEffect,
  BuildEquipPlan,
  Equipment,
  ICachedWengine,
  TargetHit,
  TargetSettings,
  Team,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  countedHits,
  getTeamTarget,
  initialTeam,
  isDisc,
  isEnemyStunned,
  teamCharacterKeys,
  withEnemyStunned,
} from '@genshin-optimizer/zzz/db'
import type {
  Calculator,
  FormulaRef,
  Tag,
  TagMapNodeEntries,
} from '@genshin-optimizer/zzz/formula'
import {
  bangbooTagMapNodeEntries,
  calculatorWithoutBangboo,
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
  toTag,
  wengineTagMapNodeEntries,
  withMember,
  withPreset,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import type { ICharacter, IDisc, IWengine } from '@genshin-optimizer/zzz/schema'
import type { TargetFrame } from '@genshin-optimizer/zzz/solver'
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
  /** Substat rolls that the discs don't have. Each counts as on an S-Rank disc. */
  extraRolls?: readonly DiscSubStatKey[]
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

/** Leaves out what doesn't change the calculator, such as the hits. */
export function squadSettings(team: Team) {
  const members = teamCharacterKeys(team)
  const { bangboo } = team
  const { hits, settings } = getTeamTarget(team)
  const stunned = isEnemyStunned(settings.conditionals, members[0])
  const bothStates = hits.some((hit) => hitPreset(hit, stunned) !== 'preset0')
  return {
    /** The squad, with the Agent it is for first */
    members,
    enemyDef: team.enemyDef,
    enemyStunMultiplier: team.enemyStunMultiplier,
    settings,
    /** With only the settings that Agents in the squad have */
    ...(bangboo && {
      bangboo: {
        ...bangboo,
        conditionals: bangboo.conditionals.filter(({ src }) =>
          members.includes(src)
        ),
      },
    }),
    /** Some hits have a Stunned enemy and others don't. */
    ...(bothStates && { bothStates }),
  }
}

/**
 * The preset with the settings of a hit. `preset0` has the shared ones, which
 * are also those of stats and limits. `preset1` is the same, except that **Enemy
 * is Stunned** is the other way round.
 * @param stunned The shared state
 */
const hitPreset = (
  hit: Pick<TargetHit, 'stunned'>,
  stunned: boolean
): Preset => ((hit.stunned ?? stunned) === stunned ? 'preset0' : 'preset1')

/**
 * The inputs for a squad's calculator. Its order decides which member the squad
 * is for, so that the gear of any member can vary.
 * @param members The squad members in the roster, in any order
 */
export function squadInputs(
  members: readonly SquadMember[],
  squad: SquadSettings
): CalculatorInputs {
  const place = ({ character }: SquadMember) =>
    squad.members.indexOf(character.key)
  const [agent, ...teammates] = [...members].sort((a, b) => place(a) - place(b))
  if (!agent || place(agent) !== 0)
    throw new Error('Expected the Agent of the squad and only its members')
  return { agent, teammates, squad }
}

/** The W-Engines that squad members wear */
export function equippedEngines(members: readonly SquadMember[]): WengineKey[] {
  return members.flatMap(({ wengine }) => (wengine ? [wengine.key] : []))
}

/** The Bangboo to load for a squad, as a list for the sheet loaders */
export const squadBangboos = ({
  bangboo,
}: Pick<SquadSettings, 'bangboo'>): BangbooKey[] =>
  bangboo ? [bangboo.key] : []

export function memberEntries({
  character,
  wengine,
  discs,
  extraRolls,
}: SquadMember): TagMapNodeEntries {
  return withMember(
    character.key,
    ...charTagMapNodeEntries(character),
    ...wengineTagMapNodeEntries(wengine),
    ...discsToTagMapNodeEntries(discs, extraRolls)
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
    equippedEngines([agent, ...teammates]),
    squadBangboos(squad)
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
    ...squadBangboos(squad),
  ].filter((key) => !loadedSheetEntries(key))
  if (missing.length)
    throw new Error(`Formula sheets not loaded: ${missing.join(', ')}`)
  const { settings, bothStates } = squad
  const { key } = agent.character
  const roster = [agent, ...teammates].map(({ character }) => character.key)
  // The order of the entries decides the order of summation.
  return zzzCalculatorWithEntries([
    ...teamData(squad.members, roster),
    ...memberEntries(agent),
    ...teammates.flatMap(memberEntries),
    ...bangbooEntries(squad),
    enemy.common.def.add(squad.enemyDef),
    enemy.common.stun_.add(squad.enemyStunMultiplier / 100),
    enemy.common.unstun_.add(1),
    ...settingsEntries(settings, key, 'preset0'),
    ...(bothStates
      ? settingsEntries(otherState(settings, key), key, 'preset1')
      : []),
  ])
}

/** Its settings are the same for every hit, whether the enemy is Stunned or not. */
function bangbooEntries({
  bangboo,
  members,
}: SquadSettings): TagMapNodeEntries {
  if (!bangboo) return []
  const { key, conditionals } = bangboo
  return [
    ...bangbooTagMapNodeEntries(bangboo, members),
    ...conditionals.map(({ src, condKey, condValue }) =>
      conditionalEntries(key, src, null)(condKey, condValue)
    ),
  ]
}

const otherState = (
  settings: TargetSettings,
  key: CharacterKey
): TargetSettings => ({
  ...settings,
  conditionals: withEnemyStunned(
    settings.conditionals,
    !isEnemyStunned(settings.conditionals, key),
    key
  ),
})

/**
 * Hits with the same settings read the same preset. Then they share formulas,
 * which makes a search faster.
 */
function settingsEntries(
  { critMode, conditionals, bonusStats, enemyStats }: TargetSettings,
  characterKey: CharacterKey,
  preset: Preset
): TagMapNodeEntries {
  return [
    ...withPreset(preset, ownBuff.common.critMode.add(critMode)),
    ...conditionals.flatMap(({ sheet, src, dst, condKey, condValue }) =>
      withPreset(
        preset,
        conditionalEntries(sheet, src, dst)(condKey, condValue)
      )
    ),
    ...bonusStats
      .filter(({ disabled }) => !disabled)
      .flatMap(({ tag, value }) =>
        withPreset(preset, {
          // bonusStats apply to own*; needs { src: key, dst: never }.
          tag: { ...tag, src: characterKey, sheet: 'agg', et: 'own' },
          value: constant(toDecimal(value, tag.q ?? '')),
        })
      ),
    ...enemyStats.flatMap(({ tag, value }) =>
      withPreset(preset, {
        tag: { ...tag, qt: 'common', et: 'enemy', sheet: 'agg' },
        value: constant(toDecimal(value, tag.q ?? '')),
      })
    ),
  ]
}

/** Reads an Agent's own numbers from their calculator, with the shared settings */
export const agentTag = (key: CharacterKey) =>
  ({ src: key, dst: key, preset: 'preset0' }) as const satisfies Tag

/**
 * Whether the Bangboo of a squad changes anything for one of its Agents: their
 * own stats, or their target through a teammate. A Vortex from Kafka's Anomaly
 * has her bonus from Pom-Pom, for example.
 */
export function bangbooEffect(
  calc: Calculator,
  { bangboo, members }: Pick<SquadSettings, 'bangboo' | 'members'>,
  agent: CharacterKey,
  target: Pick<ResolvedOptTarget, 'hits'>
): BangbooEffect | undefined {
  if (!bangboo) return undefined
  const { key } = bangboo
  const raises = (member: CharacterKey) => {
    const own = calc.withTag(agentTag(member))
    return own
      .listFormulas(ownBuff.listing.buffs)
      .some((buff) => buff.tag.sheet === key && own.compute(buff).val !== 0)
  }
  const on =
    raises(agent) ||
    (members.some(raises) &&
      targetValue(calc, agent, target) !==
        targetValue(calculatorWithoutBangboo(calc, key), agent, target))
  return { key, on }
}

/**
 * Applies the corrections of saved hits that need the squad's calculator. A hit
 * without an equivalent is left out.
 * @returns `hits` itself if they are all right
 */
export function moveTargetHits(
  hits: readonly TargetHit[],
  calc: Calculator,
  members: readonly CharacterKey[]
): readonly TargetHit[] {
  const moved = hits.map(({ ref }) =>
    moveCombinedAbloomTarget(ref, calc, members)
  )
  if (moved.every((ref, i) => ref === hits[i].ref)) return hits
  const left = hits.flatMap((hit, i) => {
    const ref = moved[i]
    return ref ? [{ ...hit, ref }] : []
  })
  // The enemy settings decide for a single hit.
  return left.length > 1 ? left : left.map(({ ref, count }) => ({ ref, count }))
}

/**
 * A hit as an Agent's build has it. It has a `tag` and a `calcRead` only while
 * it is available, so while the build lists it.
 * @param rows Those of the hit's own preset, which their reads then have too
 */
function resolveHit(ref: FormulaRef | undefined, rows: CatalogJoinedRow[]) {
  const looked = lookupFormulaRef(ref)
  const row = looked && rows.find(({ entry }) => sameFormula(entry, looked.ref))
  const live = row && dimReadForDisplay(row, looked.ref.dim, looked.ref)
  return {
    ref: looked?.ref,
    available: !!live,
    tag: live?.tag,
    entry: looked?.entry,
    calcRead: live?.read,
    dims: row ? [...row.reads.keys()] : [],
    reads: row?.reads,
  }
}

/**
 * An Agent's target: the chosen hits, otherwise the recommended one. The fields
 * of the first hit are also those of the target, for what shows a single hit.
 * With several hits, use `hits` and `available`.
 * @param saved The hits of the squad, after `moveTargetHits`
 * @param stunned Whether **Enemy is Stunned** is on in the shared settings
 * @param rows What the Agent's build lists with the settings of a preset, from
 * `liveCatalogRows`
 */
export function resolveOptTarget(
  key: CharacterKey,
  saved: readonly TargetHit[],
  stunned: boolean,
  rows: (preset: Preset) => CatalogJoinedRow[]
) {
  const chosen = saved.length
    ? saved
    : [{ ref: recommendedTarget(key), count: 1 }]
  const hits = chosen.map((hit) => {
    const preset = hitPreset(hit, stunned)
    return {
      ...resolveHit(hit.ref, rows(preset)),
      count: hit.count,
      /** Only if the hits differ in it. Otherwise see `enemyStunned`. */
      stunned: hit.stunned,
      /** Whose settings it is calculated with. `calcRead` already reads it. */
      preset,
    }
  })
  return {
    ...hits[0],
    /** Whose target it is, and who deals its hits */
    agent: key,
    hits,
    /** The hits as the squad saves them, also the recommended one */
    list: chosen,
    /** Whether the target is a total of hits by their counts */
    several: hits.length > 1,
    /** Whether the build has any of the hits. The others add nothing. */
    available: hits.some(({ available }) => available),
    /** Whether the enemy is Stunned in the shared settings */
    enemyStunned: stunned,
    /** The player hasn't chosen a target, so this is the recommended one */
    recommended: !saved.length,
  }
}

export type ResolvedOptTarget = ReturnType<typeof resolveOptTarget>
export type ResolvedTargetHit = ResolvedOptTarget['hits'][number]

/** The value of a target or another listed formula for an Agent's build */
export const agentValue = (
  calc: Calculator,
  key: CharacterKey,
  read: Read<Tag>
): number => calc.withTag(agentTag(key)).compute(read).val

/**
 * The value of an Agent's target for a build: that of its hit, or the total of
 * several hits by their counts.
 * @returns undefined if none of the hits is available
 */
export function targetValue(
  calc: Calculator,
  key: CharacterKey,
  { hits }: Pick<ResolvedOptTarget, 'hits'>
): number | undefined {
  const values = countedHits(hits).flatMap(({ calcRead, count }) =>
    calcRead ? [count * agentValue(calc, key, calcRead)] : []
  )
  return values.length ? values.reduce((sum, value) => sum + value) : undefined
}

/**
 * The target for the solver, whose score is then the same as `targetValue`.
 * @param wengines Those that a search can choose from. The hit of a W-Engine is
 * unavailable without it, but counts for the builds that have it.
 * @param geared The Agent whose gear the solver varies, if it isn't the one
 * who deals the hits
 * @returns undefined if none of the hits is available
 */
export function targetFrames(
  target: Pick<ResolvedOptTarget, 'agent' | 'hits' | 'available'>,
  wengines: readonly { key: WengineKey }[] = [],
  geared: CharacterKey = target.agent
): TargetFrame[] | undefined {
  if (!target.available) return undefined
  return countedHits(target.hits)
    .map((hit) => hitFrame(hit, target.agent, wengines, geared))
    .filter(notEmpty)
}

/**
 * The same terms in the order of `hits`, to say what each hit adds to a score.
 * One that adds nothing to any build has none.
 * @returns undefined unless the target has several hits
 */
export function hitFrames(
  { agent, hits, several, available }: ResolvedOptTarget,
  wengines: readonly { key: WengineKey }[] = [],
  geared: CharacterKey = agent
): (TargetFrame | undefined)[] | undefined {
  if (!several || !available) return undefined
  return hits.map((hit) => hitFrame(hit, agent, wengines, geared))
}

function hitFrame(
  { ref, tag: live, count, preset }: ResolvedTargetHit,
  agent: CharacterKey,
  wengines: readonly { key: WengineKey }[],
  geared: CharacterKey
): TargetFrame | undefined {
  const other = preset !== 'preset0' && { preset }
  // The solver reads a tag without an Agent for the one whose gear it varies.
  // The W-Engine of any other Agent stays, and so do the hits that it deals.
  if (agent !== geared) {
    const tag = live && { ...live, src: agent, dst: agent }
    return tag && { tag, multiplier: count, ...other }
  }
  const tag =
    live ?? (wengines.some(({ key }) => key === ref?.sheet) && toTag(ref))
  return tag ? { tag, multiplier: count, ...other } : undefined
}

/** What a build lists with the settings of each preset, listed once */
export function presetRows(key: CharacterKey, calc: Calculator) {
  const listed = new Map<Preset, CatalogJoinedRow[]>()
  return (preset: Preset): CatalogJoinedRow[] => {
    const rows =
      listed.get(preset) ??
      liveCatalogRows(key, calc.withTag({ ...agentTag(key), preset }))
    listed.set(preset, rows)
    return rows
  }
}

export type AgentSetup = CalculatorInputs & {
  /** The hits the player chose, if any */
  savedHits: readonly TargetHit[]
}

export type AgentCalculation = {
  /** Tagged with `agentTag` */
  calc: Calculator
  target: ResolvedOptTarget
  /** undefined if none of the target's hits is available */
  value: number | undefined
}

/**
 * The calculator, target and target value of an Agent.
 * @throws if a sheet isn't loaded, see `loadCalculatorSheets`
 */
export function calculateSetup(setup: AgentSetup): AgentCalculation {
  const { key } = setup.agent.character
  const { members, settings } = setup.squad
  const calc = agentCalculator(setup).withTag(agentTag(key))
  const target = resolveOptTarget(
    key,
    moveTargetHits(setup.savedHits, calc, members),
    isEnemyStunned(settings.conditionals, key),
    presetRows(key, calc)
  )
  return { calc, target, value: targetValue(calc, key, target) }
}

const isWengine = (item: Equipment): item is ICachedWengine => !isDisc(item)

/**
 * The same setup once a whole equip plan is carried out. The Agent and everyone
 * in the squad has the gear that the plan leaves them with.
 */
export function setupAfterEquip(
  setup: AgentSetup,
  { agent, slots }: Pick<BuildEquipPlan, 'agent' | 'slots'>
): AgentSetup {
  function equip(member: SquadMember): SquadMember {
    const { key } = member.character
    const swaps = slots.filter(
      ({ incoming }) => key === agent || key === incoming.location
    )
    if (!swaps.length) return member
    const pieces = swaps.map(({ incoming }) => incoming)
    // The Agent's own gear goes to whoever wore the piece that replaces it.
    const next = swaps
      .map(({ incoming, displaced }) => (key === agent ? incoming : displaced))
      .filter(notEmpty)
    const discs = [
      ...member.discs.filter(
        ({ slotKey }) =>
          !pieces.some((item) => isDisc(item) && item.slotKey === slotKey)
      ),
      ...next.filter(isDisc),
    ]
    return {
      ...member,
      wengine: pieces.some(isWengine) ? next.find(isWengine) : member.wengine,
      // The order of the entries decides the order of summation.
      discs: allDiscSlotKeys
        .map((slot) => discs.find(({ slotKey }) => slotKey === slot))
        .filter(notEmpty),
    }
  }
  return {
    ...setup,
    agent: equip(setup.agent),
    teammates: setup.teammates.map(equip),
  }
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
    savedHits: getTeamTarget(team).hits,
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
