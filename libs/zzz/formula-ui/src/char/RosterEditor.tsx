import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  useCharacter,
  useDatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { useEffect, useMemo } from 'react'
import { ResolvedOptTargetProvider } from '../hooks/useResolvedOptTarget'
import { readRosterSheets } from '../teamSheets'
import { CharacterEditorContent } from './CharacterEditor'
import { CharCalcProvider } from './CharCalcProvider'

export function RosterEditor({
  characterKey,
  onClose,
}: {
  characterKey: CharacterKey
  onClose: () => void
}) {
  const { database } = useDatabaseContext()
  const character = useCharacter(characterKey)
  const team = useTeam(characterKey)
  useEffect(() => {
    if (character && !team) database.teams.getOrCreate(characterKey)
  }, [character, team, database, characterKey])
  const tag = useMemo<Tag>(
    () => ({ src: characterKey, dst: characterKey, preset: 'preset0' }),
    [characterKey]
  )
  if (!character || !team) return null
  return (
    <TagContext.Provider value={tag}>
      <CharCalcProvider
        character={character}
        team={team}
        readSheets={readRosterSheets}
        wengineId={character.equippedWengine}
        discIds={character.equippedDiscs}
      >
        <ResolvedOptTargetProvider team={team}>
          <CharacterEditorContent
            characterKey={characterKey}
            onClose={onClose}
            optimizeLink
          />
        </ResolvedOptTargetProvider>
      </CharCalcProvider>
    </TagContext.Provider>
  )
}
