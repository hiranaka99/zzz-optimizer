import type { AgentSetup } from '@genshin-optimizer/zzz/formula-ui'
import {
  type TrialChange,
  type TrialResult,
  type TrialWork,
  tryChanges,
  useUpgradeWork,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { useMemo } from 'react'

const nothing: readonly TrialResult[] = []

/**
 * Tries out changes in the background. New arguments start over, without the
 * old results.
 * @param changes Memoized
 */
export function useTrialResults(
  setup: AgentSetup,
  changes: readonly TrialChange[]
) {
  const work = useMemo(() => ({ setup, changes }), [setup, changes])
  const inputs = useMemo(() => [work], [work])
  const result = useUpgradeWork<TrialWork, TrialResult>(inputs, tryChanges).get(
    work
  )
  const found = result?.found ?? nothing
  const results = useMemo(
    () => new Map(found.map((result) => [result.change, result])),
    [found]
  )
  return { results, state: result?.state ?? 'working' }
}
