import {
  zodReadableRows,
  zodTypedRecord,
} from '@genshin-optimizer/common/database'
import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allBangbooKeys,
  allCharacterKeys,
  allDiscSlotKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type { FormulaRef } from '@genshin-optimizer/zzz/formula'
import { z } from 'zod'
import type { DiscIds, ZzzDatabase } from '../..'
import { DataManager } from '../DataManager'
import type { ImportResult } from '../exim'
import { savedStatSchema } from './OptConfigDataManager'
import {
  conditionalSchema,
  correctTargetName,
  critModeKeys,
  maxTargetHits,
  type TargetHit,
} from './TeamDataManager'

// JSON omits unequipped slots when their value is undefined.
const gearIdSchema = z.string().optional().catch(undefined)
const discIdsSchema = zodTypedRecord(
  allDiscSlotKeys,
  gearIdSchema
) as z.ZodType<DiscIds>

const buildGearSchema = z.object({
  wengineId: gearIdSchema,
  discIds: discIdsSchema,
})

/** The pieces of a build. An empty place has no ID. */
export type BuildGear = z.infer<typeof buildGearSchema>

const generatedBuildSchema = buildGearSchema.extend({
  value: z.number(),
  /**
   * What each hit added to `value` when the search found the build, in the order
   * of the list's `hits`. Lists from before this was saved lack it.
   */
  hitValues: z.array(z.number()).optional().catch(undefined),
  /** What the build had of the list's `secondStat` at that time. */
  secondValue: z.number().optional().catch(undefined),
})

export type GeneratedBuild = z.infer<typeof generatedBuildSchema>

const dateSchema = z
  .number()
  .int()
  .positive()
  .refine((date) => Number.isFinite(new Date(date).getTime()))
  .catch(0)

/** A hit that no longer exists keeps its place, but has no `ref`. */
export type SearchedHit = Omit<TargetHit, 'ref'> & {
  ref?: FormulaRef | undefined
}

/** Its `ref` is untrusted until `checkTarget`. */
type SavedHit = Omit<SearchedHit, 'ref'> & { ref?: unknown }

const buildSearchSchema = z.object({
  buildDate: dateSchema,
  // The dimension belongs to the original formula, even if the player
  // switches to a different metric on the same hit.
  target: z.unknown().optional(),
  /** Names all hits, if the search was for several. */
  targetLabel: z.string().trim().min(1).optional().catch(undefined),
  /** What the player called the target at that time, if it had several hits. */
  targetName: z
    .string()
    .transform(correctTargetName)
    .optional()
    .catch(undefined),
  /** Whose target it was, if it wasn't that of the Agent with the gear. */
  targetAgent: z.enum(allCharacterKeys).optional().catch(undefined),
  /** Only if the search was for several. The first one is also `target`. */
  hits: z
    .array(
      z.object({
        ref: z.unknown().optional(),
        count: z.number().positive().catch(1),
        /** Only if the hits differed in it. Otherwise see `conditionals`. */
        stunned: z.boolean().optional().catch(undefined),
      })
    )
    .min(2)
    .max(maxTargetHits)
    .optional()
    .catch(undefined),
})

const bangbooEffectSchema = z.object({
  key: z.enum(allBangbooKeys),
  /** Whether it changed anything for the Agent. */
  on: z.boolean(),
})

/** What a squad's Bangboo did for the Agent of a search. */
export type BangbooEffect = z.infer<typeof bangbooEffectSchema>

const searchResultsSchema = buildSearchSchema.extend({
  builds: zodReadableRows(generatedBuildSchema),
  // What the search assumed. Lists from before these were saved lack them.
  critMode: z.enum(critModeKeys).optional().catch(undefined),
  /** Only those that were on. */
  conditionals: z.array(conditionalSchema).optional().catch(undefined),
  /** Only if the squad had one. */
  bangboo: bangbooEffectSchema.optional().catch(undefined),
  /** The player ended the search early, so better builds may exist. */
  partial: z.literal(true).optional().catch(undefined),
  /** The stat that decided between equally good builds, if one did. */
  secondStat: savedStatSchema,
})

// A saved build is an entry with an Agent and one set of pieces. It has no
// score of its own, as it is recalculated wherever it is shown.
const savedBuildSchema = buildSearchSchema.extend({
  builds: z
    .array(buildGearSchema)
    .min(1)
    .transform(([gear]) => [
      { ...gear, value: 0, hitValues: undefined, secondValue: undefined },
    ]),
  agent: z.enum(allCharacterKeys),
  name: z.string().trim().catch(''),
  savedDate: dateSchema,
  /** A Before copy, until the player names it. */
  automatic: z.literal(true).optional().catch(undefined),
})

/** How many Before copies each Agent keeps. */
export const maxBeforeCopies = 5

type SavedBuildFields = Pick<
  z.infer<typeof savedBuildSchema>,
  'agent' | 'name' | 'savedDate' | 'automatic'
>

/** The results of a search or, with an Agent, one of their saved builds. */
export type GeneratedBuildList = Omit<
  z.infer<typeof searchResultsSchema>,
  'target' | 'hits'
> & {
  target?: FormulaRef | undefined
  hits?: SearchedHit[] | undefined
} & Partial<SavedBuildFields>

export const isSavedBuild = (
  list: GeneratedBuildList | undefined
): list is GeneratedBuildList & SavedBuildFields => !!list?.agent

/** The search that found a build, to tell the player where it is from. */
export type BuildSearch = Pick<
  GeneratedBuildList,
  'target' | 'targetLabel' | 'targetName' | 'targetAgent' | 'hits' | 'buildDate'
>

export type SavedBuild = SavedBuildFields & {
  id: string
  gear: BuildGear
  /** Missing for gear that the Agent wore. */
  search?: BuildSearch | undefined
}

/** What an equip changes in the Before copies: it adds or renews one. */
export type BeforeCopyChange = {
  id: string
  list: GeneratedBuildList
  removed: string[]
}

export const isSameGear = (a: BuildGear, b: BuildGear) =>
  a.wengineId === b.wengineId &&
  allDiscSlotKeys.every((slot) => a.discIds[slot] === b.discIds[slot])

const savedNow = ({
  gear,
  search,
  ...fields
}: Omit<SavedBuild, 'id' | 'savedDate'>): GeneratedBuildList => ({
  buildDate: 0,
  ...search,
  builds: [{ ...gear, value: 0 }],
  ...fields,
  savedDate: Date.now(),
})

const characterKeySet = new Set<unknown>(allCharacterKeys)

export class GeneratedBuildListDataManager extends DataManager<
  string,
  'generatedBuildList',
  GeneratedBuildList,
  GeneratedBuildList
> {
  constructor(database: ZzzDatabase) {
    super(database, 'generatedBuildList')
  }
  protected override isUnknownStored(value: unknown) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      return false
    const agent = (value as { agent?: unknown }).agent
    return (
      typeof agent === 'string' &&
      agent.trim().length > 0 &&
      !characterKeySet.has(agent)
    )
  }
  override validate(obj: unknown): GeneratedBuildList | undefined {
    return this.read(obj, (id) => id)
  }
  /** `storedId` translates the IDs of gear in `obj` to those stored here. */
  private read(
    obj: unknown,
    storedId: (
      id: string | undefined,
      type: 'discs' | 'wengines'
    ) => string | undefined
  ): GeneratedBuildList | undefined {
    // One with an unknown Agent is invalid. It must not turn into results.
    const isSaved = (obj as { agent?: unknown } | null)?.agent !== undefined
    const result = (isSaved ? savedBuildSchema : searchResultsSchema).safeParse(
      obj
    )
    if (!result.success) return undefined

    const {
      builds: rawBuilds,
      target: _,
      targetLabel,
      targetName,
      targetAgent,
      hits,
      ...rest
    } = result.data
    const secondStat =
      'secondStat' in result.data ? result.data.secondStat : undefined

    // Validate builds with database lookups
    const builds: GeneratedBuild[] = rawBuilds.map((build) => {
      const { discIds: discIdsRaw, value, hitValues, secondValue } = build
      let wengineId = storedId(build.wengineId, 'wengines')

      // Validate wengineId exists in database
      if (wengineId && !this.database.wengines.get(wengineId))
        wengineId = undefined

      // Validate discIds - ensure each disc exists and matches its slot
      const discIds = objKeyMap(allDiscSlotKeys, (slotKey) => {
        const discId = storedId(discIdsRaw[slotKey], 'discs')
        return this.database.discs.get(discId)?.slotKey === slotKey
          ? discId
          : undefined
      })

      return {
        discIds,
        wengineId,
        value,
        ...(hits && hitValues?.length === hits.length && { hitValues }),
        ...(secondStat && secondValue !== undefined && { secondValue }),
      }
    })

    return {
      ...rest,
      builds,
      ...(targetName && { targetName }),
      ...(targetAgent && { targetAgent }),
      ...this.checkTarget({ target: result.data.target, targetLabel, hits }),
    }
  }
  /** Corrects the hits, and drops those that don't exist. */
  checkTarget({
    target: rawTarget,
    targetLabel,
    hits: rawHits,
  }: {
    target?: unknown
    targetLabel?: string | undefined
    hits?: readonly SavedHit[] | undefined
  }): Pick<GeneratedBuildList, 'target' | 'targetLabel' | 'hits'> {
    const target = this.database.validateFormulaRef(rawTarget)
    const hits = rawHits?.map(({ ref, count, stunned }) => ({
      ref: this.database.validateFormulaRef(ref),
      count,
      ...(stunned !== undefined && { stunned }),
    }))
    const known = target || hits?.some(({ ref }) => ref)
    return {
      target,
      targetLabel: known ? targetLabel : undefined,
      ...(hits && { hits }),
    }
  }
  new(data: GeneratedBuildList) {
    const id = this.generateKey()
    this.set(id, { ...data })
    return id
  }
  /** The search results with this ID, but never a saved build. */
  results(id: string | undefined): GeneratedBuildList | undefined {
    const list = this.get(id)
    return isSavedBuild(list) ? undefined : list
  }
  /** The Agent's saved builds, newest first. */
  savedBuilds(agent: CharacterKey): SavedBuild[] {
    return this.entries
      .flatMap(([id, list]) => {
        if (!isSavedBuild(list) || list.agent !== agent) return []
        const { name, savedDate, automatic, ...found } = list
        const { target, targetLabel, targetName, targetAgent } = found
        const { hits, buildDate } = found
        const search = (buildDate || targetLabel) && {
          target,
          targetLabel,
          ...(targetName && { targetName }),
          ...(targetAgent && { targetAgent }),
          buildDate,
          ...(hits && { hits }),
        }
        const [gear] = list.builds
        return {
          id,
          agent,
          name,
          savedDate,
          automatic,
          gear,
          search: search || undefined,
        }
      })
      .sort((a, b) => b.savedDate - a.savedDate)
  }
  /** Throws if the browser storage is full, and then keeps nothing. */
  saveBuild(build: Omit<SavedBuild, 'id' | 'savedDate' | 'automatic'>) {
    return this.store(this.generateKey(), savedNow(build))
  }
  /**
   * Makes a Before copy a normal saved build. Throws if the browser storage is
   * full, and then keeps the old name.
   */
  renameBuild(id: string, name: string) {
    const list = this.get(id)
    return (
      isSavedBuild(list) &&
      this.store(id, { ...list, name, automatic: undefined })
    )
  }
  /**
   * The Before copy of the gear that the Agent wears. If there is one already,
   * it gets the new date, so that it isn't the next to go. Nothing is stored
   * yet, as that has to happen together with the equip.
   */
  planBeforeCopy(
    agent: CharacterKey,
    worn: BuildGear,
    equipping: BuildGear
  ): BeforeCopyChange | undefined {
    if (!worn.wengineId && !Object.values(worn.discIds).some(Boolean)) return
    const saved = this.savedBuilds(agent)
    const same = saved.filter(({ gear }) => isSameGear(gear, worn))
    const existing = same.find(({ automatic }) => automatic)
    if (same.length && !existing) return
    const id = existing?.id ?? this.generateKey()
    const valid = this.validate(
      savedNow({ agent, name: '', gear: worn, automatic: true })
    )
    const list = valid && this.toCache(valid, id)
    if (!list) return
    const others = saved.filter((copy) => copy.automatic && copy !== existing)
    const removed = others
      // Undo takes this gear off again, and must not leave it lost.
      .filter(({ gear }) => !isSameGear(gear, equipping))
      .reverse()
      .slice(0, Math.max(0, others.length + 1 - maxBeforeCopies))
      .map(({ id }) => id)
    return { id, list, removed }
  }
  /** Unlike `set`, this changes nothing if the storage can't save it. */
  private store(id: string, list: GeneratedBuildList) {
    const valid = this.validate(list)
    const cached = valid && this.toCache(valid, id)
    if (!cached || !this.database.isCurrent()) return false
    this.saveStorageEntry(id, cached)
    this.publishSaved(id, cached)
    return true
  }
  /**
   * Reads a list from a file once all gear in it is stored. An ID that no gear
   * in the file has leaves its place empty. Here it would mean other gear.
   */
  readUpload(
    row: unknown,
    { rejectedIds, discIds, wengineIds }: ImportResult
  ): GeneratedBuildList | undefined {
    const storedIds = { discs: discIds, wengines: wengineIds }
    return this.read(row, (id, type) =>
      id && !rejectedIds[type].has(id) ? storedIds[type].get(id) : undefined
    )
  }
  private removals: { discs: Set<string>; wengines: Set<string> } | undefined
  batchRemovals(remove: () => void) {
    if (!this.size || this.removals) return remove()
    const removals = { discs: new Set<string>(), wengines: new Set<string>() }
    this.removals = removals
    try {
      remove()
    } finally {
      this.removals = undefined
      const { discs, wengines } = removals
      // Validation clears all missing references in one pass per affected list.
      if (discs.size || wengines.size)
        for (const [key, { builds }] of this.entries)
          if (
            builds.some(
              ({ discIds, wengineId }) =>
                (wengineId && wengines.has(wengineId)) ||
                allDiscSlotKeys.some((slot) => discs.has(discIds[slot] ?? ''))
            )
          )
            this.set(key, { builds })
    }
  }
  removeDisc(id: string) {
    if (this.removals) this.removals.discs.add(id)
    else if (this.size) this.remapDiscIds(new Map([[id, undefined]]))
  }
  remapDiscIds(changes: ReadonlyMap<string, string | undefined>) {
    if (!this.size || !changes.size) return
    for (const [id, list] of this.entries) {
      if (
        !list.builds.some(({ discIds }) =>
          allDiscSlotKeys.some((slot) => {
            const oldId = discIds[slot]
            return oldId && changes.has(oldId)
          })
        )
      )
        continue
      const builds = list.builds.map((build) => {
        const discIds = objKeyMap(allDiscSlotKeys, (slot) => {
          const oldId = build.discIds[slot]
          if (!oldId || !changes.has(oldId)) return oldId
          return changes.get(oldId)
        })
        return { ...build, discIds }
      })
      this.set(id, { builds })
    }
  }
  removeWengine(id: string) {
    if (this.removals) {
      this.removals.wengines.add(id)
      return
    }
    for (const [key, { builds }] of this.entries) {
      if (!builds.some((build) => build.wengineId === id)) continue
      this.set(key, {
        builds: builds.map((build) =>
          build.wengineId === id ? { ...build, wengineId: undefined } : build
        ),
      })
    }
  }
}
