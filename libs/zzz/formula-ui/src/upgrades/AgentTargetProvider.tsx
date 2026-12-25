import { notEmpty } from '@genshin-optimizer/common/util'
import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import { isMember } from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { agentTag } from '../agentCalculator'
import { readRosterSheets } from '../teamSheets'
import type { AgentUpgrades } from './agentChecks'

/**
 * Lets the name of an Agent's target render outside of that Agent's pages.
 * Suspends until the texts of its hits' sheets are loaded.
 */
export function AgentTargetProvider({
  agent: { check, target, calc },
  children,
}: {
  agent: AgentUpgrades
  children: ReactNode
}) {
  const sheets = target.hits.map(({ ref }) => ref?.sheet).filter(notEmpty)
  const members = [...new Set(sheets.filter(isMember))]
  if (members.length) readRosterSheets(members, [])
  return (
    <TagContext.Provider value={agentTag(check.key)}>
      <CalcContext.Provider value={(calc ?? null) as Calculator | null}>
        {children}
      </CalcContext.Provider>
    </TagContext.Provider>
  )
}
