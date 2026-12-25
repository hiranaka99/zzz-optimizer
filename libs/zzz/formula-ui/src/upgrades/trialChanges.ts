import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  type AgentSetup,
  calculateSetup,
  loadCalculatorSheets,
  type SquadMember,
  type SquadSettings,
} from '../agentCalculator'

/** Something to try out in a calculation. It is never saved. */
export type TrialChange = {
  /** Whose record or gear it replaces, which need not be who the target is of */
  member: CharacterKey
  /** What they have instead. The rest of their build stays as it is. */
  build?: Partial<SquadMember>
  /** The whole list that the squad has instead of its own */
  conditionals?: SquadSettings['settings']['conditionals']
}

/** The same setup with a change made */
export function setupAfterChange(
  setup: AgentSetup,
  { member: key, build, conditionals }: TrialChange
): AgentSetup {
  const change = (member: SquadMember) =>
    member.character.key === key ? { ...member, ...build } : member
  const { squad } = setup
  return {
    ...setup,
    squad: conditionals
      ? { ...squad, settings: { ...squad.settings, conditionals } }
      : squad,
    agent: change(setup.agent),
    teammates: setup.teammates.map(change),
  }
}

/**
 * The target's value after each change on its own, in their order. Each value is
 * calculated when it is asked for, so that a page can pause in between. It is
 * undefined if the change leaves none of the target's hits available.
 * @throws if a sheet isn't loaded, see `loadCalculatorSheets`
 */
export function* targetsAfter(
  setup: AgentSetup,
  changes: Iterable<TrialChange>
): Generator<number | undefined> {
  for (const change of changes)
    yield calculateSetup(setupAfterChange(setup, change)).value
}

export type TrialWork = { setup: AgentSetup; changes: readonly TrialChange[] }

export type TrialResult = {
  change: TrialChange
  /** undefined if the change leaves none of the target's hits available */
  value: number | undefined
  /** The target's value without the change */
  current: number | undefined
}

/** Longest that the page has to wait, except for a single calculation */
const stepMs = 8

/**
 * Loads what the changes need, then tries them out in small steps. The page can
 * work in between, also before the first one. Ends without a word once `signal`
 * is aborted. For `useUpgradeWork`.
 */
export async function* tryChanges(
  { setup, changes }: TrialWork,
  signal: AbortSignal
): AsyncGenerator<TrialResult[]> {
  const nextStep = async () => {
    if (!signal.aborted) await new Promise((resolve) => setTimeout(resolve))
    return !signal.aborted
  }
  if (!changes.length || !(await nextStep())) return
  await Promise.all(
    [setup, ...changes.map((change) => setupAfterChange(setup, change))].map(
      loadCalculatorSheets
    )
  )
  if (!(await nextStep())) return
  const { value: current } = calculateSetup(setup)
  const values = targetsAfter(setup, changes)
  let next = 0
  while (next < changes.length && (await nextStep())) {
    const end = performance.now() + stepMs
    const results: TrialResult[] = []
    do
      results.push({
        change: changes[next++],
        value: values.next().value,
        current,
      })
    while (next < changes.length && performance.now() < end)
    yield results
  }
}
