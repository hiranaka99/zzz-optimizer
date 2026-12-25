import { objKeyMap } from '@genshin-optimizer/common/util'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  getMainCharacterKey,
  type ICachedCharacter,
  type Team,
  teamCharacterKeys,
} from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  useStableTeamSlice,
  useTargetSetting,
} from '@genshin-optimizer/zzz/db-ui'
import {
  agentTag,
  CharCalcProvider,
  ResolvedOptTargetProvider,
  useSetConditionals,
} from '@genshin-optimizer/zzz/formula-ui'
import { CharacterName } from '@genshin-optimizer/zzz/ui/character'
import { type ReactNode, useCallback, useMemo } from 'react'

/**
 * Decides whose gear changes and whose setup is used, for everything in it. Read
 * them with `useCharacterContext` and `useSetupOwner`.
 * @param character The Agent whose gear changes. The filters, the limits, the
 * results and equipping belong to them.
 * @param team The setup that is used: its squad, target, hit mode, conditionals,
 * bonus stats and enemy. It can belong to another Agent, if `character` is in
 * that squad and its owner is in the roster.
 */
export function SetupProvider({
  character,
  team,
  children,
}: {
  character: ICachedCharacter
  team: Team
  children: ReactNode
}) {
  const { key } = character
  const owner = getMainCharacterKey(team)
  const members = useStableTeamSlice(team, teamCharacterKeys)
  const srcDstDisplayContextValue = useMemo(() => {
    const charDisplay = objKeyMap(members, (ck) => (
      <CharacterName characterKey={ck} />
    ))
    return {
      srcDisplay: charDisplay,
      dstDisplay: charDisplay,
      // ZZZ: src is TagContext / teammate card; dst picker deferred (too confusing).
      showSrcPicker: false,
      showDstPicker: false,
    }
  }, [members])
  const setConditionals = useSetConditionals(owner)
  const setConditional = useCallback<SetConditionalFunc>(
    (sheet, condKey, src, dst, condValue) =>
      setConditionals([{ sheet, condKey, src, dst, condValue }]),
    [setConditionals]
  )
  const tag = useMemo(() => agentTag(key), [key])
  const conditionals = useTargetSetting(owner, 'conditionals')
  return (
    <CharacterContext.Provider value={character}>
      <TagContext.Provider value={tag}>
        <CharCalcProvider
          character={character}
          team={team}
          wengineId={character.equippedWengine}
          discIds={character.equippedDiscs}
        >
          <ResolvedOptTargetProvider team={team}>
            <SrcDstDisplayContext.Provider value={srcDstDisplayContextValue}>
              <ConditionalValuesContext.Provider value={conditionals}>
                <SetConditionalContext.Provider value={setConditional}>
                  {children}
                </SetConditionalContext.Provider>
              </ConditionalValuesContext.Provider>
            </SrcDstDisplayContext.Provider>
          </ResolvedOptTargetProvider>
        </CharCalcProvider>
      </TagContext.Provider>
    </CharacterContext.Provider>
  )
}
