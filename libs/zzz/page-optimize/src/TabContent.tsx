import { CalcContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  FormulaTextCacheContext,
  SheetStructureContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  CharacterContext,
  OptConfigContext,
} from '@genshin-optimizer/zzz/db-ui'
import {
  ResolvedOptTargetContext,
  TeamEntriesContext,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { Activity, memo, type ReactNode, useContext } from 'react'

/** Activity disconnects subscriptions but can still prerender hidden children.
 * Keep the last visible calculation inputs until the tab resumes. */
export function TabContent({
  active,
  children,
}: {
  active: boolean
  children: ReactNode
}) {
  const shared = useContext(TeamEntriesContext)
  const structure = useContext(SheetStructureContext)
  const calc = useContext(CalcContext)
  const character = useContext(CharacterContext)
  const config = useContext(OptConfigContext)
  const target = useResolvedOptTarget()
  const conditionals = useContext(ConditionalValuesContext)
  const cache = useContext(FormulaTextCacheContext)
  return (
    <Activity mode={active ? 'visible' : 'hidden'}>
      <VisibleContent active={active}>
        <TeamEntriesContext.Provider value={shared}>
          <SheetStructureContext.Provider value={structure}>
            <CalcContext.Provider value={calc}>
              <FormulaTextCacheContext.Provider value={cache}>
                <ConditionalValuesContext.Provider value={conditionals}>
                  <ResolvedOptTargetContext.Provider value={target}>
                    <OptConfigContext.Provider value={config}>
                      <CharacterContext.Provider value={character}>
                        {children}
                      </CharacterContext.Provider>
                    </OptConfigContext.Provider>
                  </ResolvedOptTargetContext.Provider>
                </ConditionalValuesContext.Provider>
              </FormulaTextCacheContext.Provider>
            </CalcContext.Provider>
          </SheetStructureContext.Provider>
        </TeamEntriesContext.Provider>
      </VisibleContent>
    </Activity>
  )
}

const VisibleContent = memo(
  ({ children }: { active: boolean; children: ReactNode }) => children,
  (_, next) => !next.active
)
