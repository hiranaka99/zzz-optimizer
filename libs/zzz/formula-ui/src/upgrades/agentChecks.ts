import { notEmpty, objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type BangbooEffect,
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
  bangbooEffect,
  calculateSetup,
  loadCalculatorSheets,
  readAgentSetup,
  targetFrames,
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

/** Whether there is a build to compare discs with */
export const hasGear = ({
  wengine,
  equipped,
}: Pick<UpgradeSetup, 'wengine' | 'equipped'>) =>
  !!wengine || Object.values(equipped).some(Boolean)

export type AgentUpgrades = {
  check: AgentCheck
  /** Not `available` if the Agent's build can't calculate any of its hits */
  target: AgentCalculation['target']
  bangboo: BangbooEffect | undefined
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
    bangboo: bangbooEffect(calc, check.setup.squad, check.key, target),
    calc: target.hits.some(({ tag }) => tag && hasDynamicAttribute(tag))
      ? calc
      : undefined,
  }
  yield [{ ...agent, upgrades: [] }]
  const frames = targetFrames(target)
  if (!frames) return
  const { key: characterKey, wengine, equipped, discs } = check
  const setup = { characterKey, calc, target: frames, wengine, equipped }
  for await (const upgrades of findUpgrades(setup, discs, signal))
    yield [{ ...agent, upgrades }]
}
