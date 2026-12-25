import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  type SetConditionalFunc,
  SheetStructureContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import type { TeamConditional } from '@genshin-optimizer/zzz/db'
import { type ReactNode, useCallback, useMemo } from 'react'
import {
  type AgentSetup,
  agentCalculator,
  agentTag,
  equippedEngines,
  squadBangboos,
} from '../agentCalculator'
import { ZzzSheetUiProviders } from '../char/CharCalcProvider'
import { TrialConditionalsContext, useSetConditionals } from '../hooks'
import { readTeamSheets, wengineUiSheets } from '../teamSheets'
import { setupAfterChange, type TrialChange } from './trialChanges'

/**
 * Shows the sheets inside as they are with a trial change made, for the squad
 * member it changes. Their controls only call `onConditionals`, so nothing in
 * there can change the squad. Suspends while a sheet loads.
 * @param change Memoized
 */
export function TrialSheetProvider({
  setup,
  change,
  onConditionals,
  children,
}: {
  setup: AgentSetup
  change: TrialChange
  onConditionals: (updates: readonly TeamConditional[]) => void
  children: ReactNode
}) {
  const trial = useMemo(() => setupAfterChange(setup, change), [setup, change])
  const { agent, teammates, squad } = trial
  readTeamSheets(
    squad.members,
    equippedEngines([agent, ...teammates]),
    squadBangboos(squad)
  )
  const calc = useMemo(() => agentCalculator(trial) as Calculator, [trial])
  // Formula texts belong to one calculator.
  const formulaTextCache = useMemo(() => new Map(), [calc])
  const { conditionals } = squad.settings
  const trialConditionals = useMemo(
    () => ({ conditionals, change: onConditionals }),
    [conditionals, onConditionals]
  )
  return (
    <ZzzSheetUiProviders formulaTextCache={formulaTextCache}>
      <SheetStructureContext.Provider value={null}>
        <CalcContext.Provider value={calc}>
          <TrialConditionalsContext.Provider value={trialConditionals}>
            <MemberSheets
              main={agent.character.key}
              member={change.member}
              conditionals={conditionals}
            >
              {children}
            </MemberSheets>
          </TrialConditionalsContext.Provider>
        </CalcContext.Provider>
      </SheetStructureContext.Provider>
    </ZzzSheetUiProviders>
  )
}

function MemberSheets({
  main,
  member,
  conditionals,
  children,
}: {
  main: CharacterKey
  member: CharacterKey
  conditionals: readonly TeamConditional[]
  children: ReactNode
}) {
  const setConditionals = useSetConditionals(main)
  const setConditional = useCallback<SetConditionalFunc>(
    (sheet, condKey, src, dst, condValue) =>
      setConditionals([{ sheet, condKey, src, dst, condValue }]),
    [setConditionals]
  )
  const tag = useMemo(
    () => ({ ...agentTag(main), src: member }),
    [main, member]
  )
  // A sheet lists the settings of every wearer. Leave out the other members'.
  const own = useMemo(
    () => conditionals.filter(({ src }) => src === member),
    [conditionals, member]
  )
  return (
    <TagContext.Provider value={tag}>
      <ConditionalValuesContext.Provider value={own}>
        <SetConditionalContext.Provider value={setConditional}>
          {children}
        </SetConditionalContext.Provider>
      </ConditionalValuesContext.Provider>
    </TagContext.Provider>
  )
}

/**
 * Whether a W-Engine has effects to switch on, and its wearer has none of them
 * on. Its sheet must be loaded, as it is inside `TrialSheetProvider`.
 */
export function allEffectsOff(
  key: WengineKey,
  wearer: CharacterKey,
  conditionals: readonly TeamConditional[]
): boolean {
  // Settings that only refine an effect, such as who built up an Anomaly, are
  // no conditional documents.
  const effects = (wengineUiSheets[key]?.documents ?? []).flatMap((document) =>
    document.type === 'conditional' ? [document.conditional.metadata.name] : []
  )
  return (
    !!effects.length &&
    !conditionals.some(
      ({ sheet, src, condKey, condValue }) =>
        condValue &&
        sheet === key &&
        src === wearer &&
        effects.includes(condKey)
    )
  )
}
