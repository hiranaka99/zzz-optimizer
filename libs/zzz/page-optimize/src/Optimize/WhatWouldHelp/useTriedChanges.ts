import type { AgentSetup } from '@genshin-optimizer/zzz/formula-ui'
import {
  type ChangeWork,
  type SetupChange,
  type TriedChange,
  tryChanges,
  useUpgradeWork,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { useMemo } from 'react'

const nothing: readonly TriedChange[] = []

/**
 * Tries out changes in the background. New arguments start over, without the
 * old results.
 * @param changes Memoized
 */
export function useTriedChanges(
  setup: AgentSetup,
  changes: readonly SetupChange[]
) {
  const work = useMemo(() => ({ setup, changes }), [setup, changes])
  const inputs = useMemo(() => [work], [work])
  const result = useUpgradeWork<ChangeWork, TriedChange>(
    inputs,
    tryChanges
  ).get(work)
  const found = result?.found ?? nothing
  const results = useMemo(
    () => new Map(found.map((tried) => [tried.change, tried])),
    [found]
  )
  return { results, state: result?.state ?? 'working' }
}
