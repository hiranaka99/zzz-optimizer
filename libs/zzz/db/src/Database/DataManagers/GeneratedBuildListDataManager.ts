import { zodTypedRecord } from '@genshin-optimizer/common/database'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { FormulaRef } from '@genshin-optimizer/zzz/formula'
import { z } from 'zod'
import type { DiscIds, IZZZDatabase, ZzzDatabase } from '../..'
import { DataManager } from '../DataManager'
import type { ImportResult } from '../exim'
import { conditionalSchema, critModeKeys } from './TeamDataManager'

// JSON omits unequipped slots when their value is undefined.
const discIdValueSchema = z.string().optional()
const discIdsSchema = zodTypedRecord(
  allDiscSlotKeys,
  discIdValueSchema
) as z.ZodType<DiscIds>

const generatedBuildSchema = z.object({
  value: z.number(),
  wengineId: z.string().optional(),
  discIds: discIdsSchema,
})

export type GeneratedBuild = z.infer<typeof generatedBuildSchema>

const generatedBuildListSchema = z.object({
  builds: z.array(generatedBuildSchema).catch([]),
  buildDate: z
    .number()
    .int()
    .positive()
    .refine((date) => Number.isFinite(new Date(date).getTime()))
    .catch(0),
  // The dimension belongs to the original formula, even if the player
  // switches to a different metric on the same hit.
  target: z.unknown().optional(),
  targetLabel: z.string().trim().min(1).optional().catch(undefined),
  // What the search assumed. Lists from before these were saved lack them.
  critMode: z.enum(critModeKeys).optional().catch(undefined),
  /** Only those that were on. */
  conditionals: z.array(conditionalSchema).optional().catch(undefined),
  /** The player ended the search early, so better builds may exist. */
  partial: z.literal(true).optional().catch(undefined),
})

export type GeneratedBuildList = Omit<
  z.infer<typeof generatedBuildListSchema>,
  'target'
> & { target?: FormulaRef | undefined }

export class GeneratedBuildListDataManager extends DataManager<
  string,
  'generatedBuildList',
  GeneratedBuildList,
  GeneratedBuildList
> {
  constructor(database: ZzzDatabase) {
    super(database, 'generatedBuildList')
  }
  override validate(obj: unknown): GeneratedBuildList | undefined {
    return this.read(obj, (wengineId) => wengineId)
  }
  /** `storedId` translates the W-Engine IDs of `obj` to those stored here. */
  private read(
    obj: unknown,
    storedId: (wengineId: string) => string | undefined
  ): GeneratedBuildList | undefined {
    const result = generatedBuildListSchema.safeParse(obj)
    if (!result.success) return undefined

    const { builds: rawBuilds, target: _, targetLabel, ...run } = result.data
    const target = this.database.validateFormulaRef(result.data.target)

    // Validate builds with database lookups
    const builds: GeneratedBuild[] = rawBuilds.map((build) => {
      const { discIds: discIdsRaw, value } = build
      let wengineId = build.wengineId && storedId(build.wengineId)

      // Validate wengineId exists in database
      if (wengineId && !this.database.wengines.get(wengineId))
        wengineId = undefined

      // Validate discIds - ensure each disc exists and matches its slot
      const discIds = objKeyMap(allDiscSlotKeys, (slotKey) =>
        this.database.discs.get(discIdsRaw[slotKey])?.slotKey === slotKey
          ? discIdsRaw[slotKey]
          : undefined
      )

      return { discIds, wengineId, value }
    })

    return {
      ...run,
      builds,
      target,
      targetLabel: target ? targetLabel : undefined,
    }
  }
  new(data: GeneratedBuildList) {
    const id = this.generateKey()
    this.set(id, { ...data })
    return id
  }
  override importZOOD(
    zood: IZZZDatabase,
    { rejectedIds, wengineIds }: ImportResult
  ) {
    // Imported lists replace a whole run. Merging with the existing ID as a
    // partial update would assign its target to an unrelated legacy score.
    const lists = zood[this.dataKey]
    if (!Array.isArray(lists)) return
    for (const entry of lists) {
      const id = entry?.id
      if (typeof id !== 'string' || !id) continue
      const list = this.read(entry, (wengineId) =>
        rejectedIds.wengines.has(wengineId)
          ? undefined
          : (wengineIds.get(wengineId) ?? wengineId)
      )
      if (!list) continue
      const builds = list.builds.map(({ value, wengineId, discIds }) => ({
        value,
        wengineId,
        discIds: objKeyMap(allDiscSlotKeys, (slot) =>
          rejectedIds.discs.has(discIds[slot]) ? undefined : discIds[slot]
        ),
      }))
      this.setValidated(
        id,
        { ...list, builds },
        this.get(id) ? 'update' : 'new'
      )
    }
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
