import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { useCharacterContext } from '@genshin-optimizer/zzz/db-ui'
import type { Calculator } from '@genshin-optimizer/zzz/formula'
import type { ICharacter } from '@genshin-optimizer/zzz/schema'
import { createContext, type ReactNode, useContext, useMemo } from 'react'
import {
  agentTag,
  type SquadMember,
  type SquadSettings,
} from '../agentCalculator'

/**
 * What a page calculates with, except for the gear of its Agent. That is all
 * that differs between the equipped calculation and each expanded build.
 */
export type TeamEntries = {
  /** The Agent whose gear changes, without that gear */
  character: ICharacter
  /** The squad whose setup is used, with the Agent it is for first */
  members: CharacterKey[]
  /** The other squad members in the roster, with their gear */
  teammates: readonly SquadMember[]
  squad: SquadSettings
}

export const TeamEntriesContext = createContext<TeamEntries | null>(null)

/**
 * The Agent whose setup is used: their squad, target, hit mode, conditionals,
 * bonus stats and enemy. The gear, filters, limits and results belong to the
 * Agent of `useCharacterContext`, who can be another member of that squad.
 */
export function useSetupOwner(): CharacterKey | undefined {
  const character = useCharacterContext()
  return useContext(TeamEntriesContext)?.squad.members[0] ?? character?.key
}

/** The Agent whose setup is used, unless the page already reads their numbers. */
function useOtherOwner() {
  const { src } = useContext(TagContext)
  const owner = useSetupOwner()
  return owner === src ? undefined : owner
}

/**
 * Reads with the numbers of the Agent whose target is used, as their hits do.
 * @param calc The calculator of the page
 * @returns `calc` itself if it already does, to share what it listed
 */
export function useSetupOwnerCalc<Calc extends Calculator | null | undefined>(
  calc: Calc
): Calc {
  const owner = useOtherOwner()
  return useMemo(
    () => (owner && calc ? (calc.withTag(agentTag(owner)) as Calc) : calc),
    [owner, calc]
  )
}

/**
 * Goes around whatever names a hit of the target or edits it. The page reads
 * with the numbers of the Agent whose gear changes, but a hit's name, attribute
 * and settings can depend on the Agent who deals it.
 */
export function SetupOwnerTag({ children }: { children: ReactNode }) {
  const current = useContext(TagContext)
  const owner = useOtherOwner()
  const tag = useMemo(
    () => (owner ? agentTag(owner) : current),
    [owner, current]
  )
  return <TagContext.Provider value={tag}>{children}</TagContext.Provider>
}
