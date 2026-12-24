import { notEmpty, objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  defaultOptConfig,
  getTeamOptConfigId,
  type ICachedDisc,
  type ICachedWengine,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  findUpgrades,
  getUpgradeDiscs,
  type Upgrade,
  type UpgradeSetup,
} from '@genshin-optimizer/zzz/solver'
import {
  type AgentCalculation,
  type AgentSetup,
  calculateSetup,
  loadCalculatorSheets,
  readAgentSetup,
} from '../agentCalculator'
import { hasDynamicAttribute } from '../hooks/useDynamicAttribute'

/** Everything that decides what some discs would do for an Agent. */
export type AgentCheck = {
  key: CharacterKey
  setup: AgentSetup
  wengine: ICachedWengine | undefined
  equipped: UpgradeSetup['equipped']
  /** The discs that this Agent's search could use */
  discs: ICachedDisc[]
}

/**
 * What to check `discs` against, for each Agent in the roster. Reads only: an
 * Agent whose search was never set up gets the filters that it would start with.
 * @throws if saved squads haven't been checked yet, see `readAgentSetup`
 */
export function readAgentChecks(
  database: ZzzDatabase,
  protectedAgents: readonly CharacterKey[],
  discs: readonly ICachedDisc[]
): AgentCheck[] {
  const { chars, teams, optConfigs, wengines } = database
  return chars.keys
    .map((key): AgentCheck | undefined => {
      const character = chars.get(key)
      const setup = readAgentSetup(database, key)
      if (!character || !setup) return undefined
      const team = teams.get(key)
      const filters =
        optConfigs.get((team && getTeamOptConfigId(team, key)) ?? '') ??
        defaultOptConfig(key)
      return {
        key,
        setup,
        wengine: wengines.get(character.equippedWengine),
        equipped: objKeyMap(allDiscSlotKeys, (slot) =>
          database.discs.get(character.equippedDiscs[slot])
        ),
        discs: getUpgradeDiscs(
          key,
          setup.squad.members,
          protectedAgents,
          filters,
          discs
        ),
      }
    })
    .filter(notEmpty)
}

export const hasGear = ({ wengine, equipped }: AgentCheck) =>
  !!wengine || Object.values(equipped).some(Boolean)

// These say nothing about the stats or the wearer of a piece.
const unusedFields = new Set(['lock', 'trash'])
const signature = (check: AgentCheck) =>
  JSON.stringify(check, (field, value) =>
    unusedFields.has(field) ? undefined : value
  )

/** Keeps the object of each Agent for whom nothing that counts has changed. */
export function keepAgentChecks(
  previous: readonly AgentCheck[],
  next: AgentCheck[]
): readonly AgentCheck[] {
  const old = new Map(previous.map((check) => [check.key, check]))
  const kept = next.map((check) => {
    const before = old.get(check.key)
    return before && signature(before) === signature(check) ? before : check
  })
  return kept.length === previous.length &&
    kept.every((check, i) => check === previous[i])
    ? previous
    : kept
}

export type AgentUpgrades = {
  check: AgentCheck
  /** Inactive if the Agent's build can't calculate it */
  target: AgentCalculation['target']
  /** Only for a target whose name depends on the squad */
  calc: AgentCalculation['calc'] | undefined
  /** The next few results */
  upgrades: Upgrade[]
}

/**
 * Loads an Agent's sheets, resolves their target, then compares the discs with
 * the ones they wear. Works in small steps, like `findUpgrades`.
 */
export async function* findAgentUpgrades(
  check: AgentCheck,
  signal: AbortSignal
): AsyncGenerator<AgentUpgrades[]> {
  await loadCalculatorSheets(check.setup)
  // Loaded sheets don't leave the page any time in between.
  await new Promise((resolve) => setTimeout(resolve))
  if (signal.aborted) return
  const { calc, target } = calculateSetup(check.setup)
  const agent = {
    check,
    target,
    calc: target.tag && hasDynamicAttribute(target.tag) ? calc : undefined,
  }
  yield [{ ...agent, upgrades: [] }]
  if (!target.tag) return
  const { key: characterKey, wengine, equipped, discs } = check
  const setup = { characterKey, calc, target: target.tag, wengine, equipped }
  for await (const upgrades of findUpgrades(setup, discs, signal))
    yield [{ ...agent, upgrades }]
}
