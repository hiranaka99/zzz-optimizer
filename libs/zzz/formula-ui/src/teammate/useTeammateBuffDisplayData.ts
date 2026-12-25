import type { Preset } from '@genshin-optimizer/game-opt/engine'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  type Document,
  SheetStructureContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey, DiscSetKey } from '@genshin-optimizer/zzz/consts'
import type { useWengine } from '@genshin-optimizer/zzz/db-ui'
import {
  type Calculator,
  conditionalKeysFromReads,
  listTeammateTeamBuffReads,
  own,
  teamBuffListingKey,
  teammateConditionalKeysReadByMain,
} from '@genshin-optimizer/zzz/formula'
import { useCallback, useContext, useMemo } from 'react'
import { useZzzCalcContext } from '../hooks'
import { charSheets, wengineUiSheets } from '../teamSheets'
import { type DiscDisplay, discDisplaysFromSets } from './discTeamBuffDisplays'
import {
  buffListingKeysInDocuments,
  filterDocumentsForTeamBuffs,
  isStatsDependentSharedTarget,
  kitDocumentsForMindscape,
  listingKeysFromTags,
} from './teamBuffDocuments'

type UseTeammateBuffDisplayDataArgs = {
  teammateKey: CharacterKey
  mindscape: number
  sets: Partial<Record<DiscSetKey, number>>
  wengine: ReturnType<typeof useWengine>
  /** Whose settings apply. `preset0` has the shared ones of the target. */
  preset?: Preset
}

// Document filtering depends on the discovered keys, regardless of order.
function useStableKeys(keys: Set<string>) {
  const signature = useMemo(() => [...keys].sort().join('\0'), [keys])
  // biome-ignore lint/correctness/useExhaustiveDependencies: sheet and conditional identifiers cannot contain NUL.
  return useMemo(() => keys, [signature])
}

export function useTeammateBuffDisplayData({
  teammateKey,
  mindscape,
  sets,
  wengine,
  preset = 'preset0',
}: UseTeammateBuffDisplayDataArgs) {
  const discovery = useContext(SheetStructureContext) as Calculator | null
  const fallback = useZzzCalcContext(!discovery)
  const tag = useContext(TagContext)
  const calc = useMemo(
    () => discovery?.withTag(tag) ?? fallback,
    [discovery, tag, fallback]
  )
  const teamBuffReads = useMemo(
    // Team-buff UI discovery is driven by formula listings.
    () => listTeammateTeamBuffReads(calc, teammateKey, mindscape),
    [calc, teammateKey, mindscape]
  )
  const mainKey = tag.dst as CharacterKey | null | undefined
  const usedConditionalKeys = useStableKeys(
    useMemo(
      // Keep conditionals that gate displayed buffs, even without a direct field
      // row, or that change a stat of the teammate that the main unit scales with.
      () =>
        new Set(
          calc && [
            ...conditionalKeysFromReads(calc, teamBuffReads, preset),
            ...(mainKey
              ? teammateConditionalKeysReadByMain(
                  calc,
                  teammateKey,
                  mainKey,
                  preset
                )
              : []),
          ]
        ),
      [calc, teamBuffReads, preset, teammateKey, mainKey]
    )
  )
  const teamBuffListingKeys = useStableKeys(
    useMemo(
      () => listingKeysFromTags(teamBuffReads.map(({ tag }) => tag)),
      [teamBuffReads]
    )
  )
  const inRoster = useMemo(
    () =>
      !calc ||
      String(
        calc
          .withTag({ src: teammateKey, dst: teammateKey })
          .compute(own.char.key).val
      ) === teammateKey,
    [calc, teammateKey]
  )
  const filterTeamBuffDocuments = useCallback(
    (documents: Document[]) =>
      filterDocumentsForTeamBuffs(
        documents,
        teamBuffListingKeys,
        usedConditionalKeys,
        mindscape,
        inRoster
      ),
    [teamBuffListingKeys, usedConditionalKeys, mindscape, inRoster]
  )
  const rawKitDocuments = useMemo(
    () => kitDocumentsForMindscape(charSheets[teammateKey]!, mindscape),
    [teammateKey, mindscape]
  )
  const kitDocuments = useMemo(
    // Skip locked mN tabs, then keep only teammate→main relevant rows.
    () => filterTeamBuffDocuments(rawKitDocuments),
    [rawKitDocuments, filterTeamBuffDocuments]
  )
  const hiddenOutsideRoster = useMemo(
    () => !inRoster && rawKitDocuments.some(isStatsDependentSharedTarget),
    [inRoster, rawKitDocuments]
  )
  const wengineKey = wengine?.key
  const wengineDocuments = useMemo(
    () =>
      wengineKey
        ? filterTeamBuffDocuments(wengineUiSheets[wengineKey]?.documents ?? [])
        : [],
    [wengineKey, filterTeamBuffDocuments]
  )
  const discDisplays: DiscDisplay[] = useMemo(
    () => discDisplaysFromSets(sets, filterTeamBuffDocuments),
    [sets, filterTeamBuffDocuments]
  )
  const listingOnlyReads = useMemo(() => {
    // Fallback: buff in listing but not covered by any filtered sheet document.
    const covered = buffListingKeysInDocuments([
      ...kitDocuments,
      ...wengineDocuments,
      ...discDisplays.flatMap(({ pieces }) =>
        pieces.flatMap(({ documents }) => documents)
      ),
    ])
    return teamBuffReads.filter((read) => {
      const key = teamBuffListingKey(read.tag)
      return key && !covered.has(key)
    })
  }, [teamBuffReads, kitDocuments, wengineDocuments, discDisplays])

  return {
    kitDocuments,
    wengineDocuments,
    discDisplays,
    listingOnlyReads,
    hiddenOutsideRoster,
  }
}
