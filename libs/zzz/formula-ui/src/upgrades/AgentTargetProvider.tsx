import { notEmpty } from '@genshin-optimizer/common/util'
import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import { type FormulaRef, isMember } from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { agentTag } from '../agentCalculator'
import { loadRosterSheets } from '../teamSheets'
import type { AgentCheck, AgentUpgrades } from './agentChecks'

type TargetHits = { hits: readonly { ref?: FormulaRef | undefined }[] }

/**
 * Loads the sheets with the names of a target's hits.
 * @returns undefined if all of them are loaded
 */
export function loadTargetNames({
  hits,
}: TargetHits): Promise<unknown> | undefined {
  const sheets = hits.map(({ ref }) => ref?.sheet).filter(notEmpty)
  const members = [...new Set(sheets.filter(isMember))]
  return members.length ? loadRosterSheets(members, []) : undefined
}

/**
 * Lets the name of an Agent's target render outside of that Agent's pages.
 * Suspends until the texts of its hits' sheets are loaded.
 */
export function AgentTargetProvider({
  agent: { check, target, calc },
  children,
}: {
  agent: Pick<AgentUpgrades, 'calc'> & {
    target: TargetHits
    check: Pick<AgentCheck, 'key'>
  }
  children: ReactNode
}) {
  const pending = loadTargetNames(target)
  if (pending) throw pending
  return (
    <TagContext.Provider value={agentTag(check.key)}>
      <CalcContext.Provider value={(calc ?? null) as Calculator | null}>
        {children}
      </CalcContext.Provider>
    </TagContext.Provider>
  )
}
