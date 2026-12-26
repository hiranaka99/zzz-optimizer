import {
  zodBoolean,
  zodFilteredArray,
  zodNumericLiteralWithDefault,
  zodReadableRows,
} from '@genshin-optimizer/common/database'
import {
  removeUndefinedFields,
  shallowCompareObj,
  validateValue,
} from '@genshin-optimizer/common/util'
import type { AttributeKey, SpecialtyKey } from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  allDiscSetKeys,
  allSpecialtyKeys,
  type DiscMainStatKey,
  type DiscSetKey,
  discMaxLevel,
  discSlotToMainStatKeys,
  wengineMaxLevel,
} from '@genshin-optimizer/zzz/consts'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { z } from 'zod'
import type { ZzzDatabase } from '../..'
import { DataManager } from '../DataManager'
import type { GeneratedBuildList } from './GeneratedBuildListDataManager'

export const maxBuildsToShowList = [1, 2, 3, 5, 10] as const
export const maxBuildsToShowDefault = 5

export const statFilterStatKeys = [
  'hp',
  'def',
  'atk',
  'dmg_',
  'enerRegen_',
  'enerRegen',
  'crit_',
  'crit_dmg_',
  'pen',
  'pen_',
  'anomProf',
  'anomMas',
  'impact',
  'dazeInc_',
  'sheerForce',
] as const
export type StatFilterStatKey = (typeof statFilterStatKeys)[number]
export const statFilterStatQtKeys = ['final', 'combat', 'initial'] as const

export type StatFilterTag = {
  q: StatFilterStatKey
  qt?: (typeof statFilterStatQtKeys)[number]
  attribute?: AttributeKey
}

const statFilterTagSchema = z.object({
  q: z.string(),
  qt: z.string().optional(),
  attribute: z.string().optional(),
}) as z.ZodType<StatFilterTag>

/** Corrects everything but the stat itself. An unknown one gives nothing. */
function correctStatTag(tag: StatFilterTag): StatFilterTag | undefined {
  const q = validateValue(tag.q, statFilterStatKeys)
  if (!q) return
  const qt =
    validateValue(tag.qt, statFilterStatQtKeys) ?? statFilterStatQtKeys[0]
  const attribute =
    q === 'dmg_' && tag.attribute
      ? validateValue(tag.attribute, allAttributeKeys)
      : undefined
  return removeUndefinedFields({ q, qt, attribute }) as StatFilterTag
}

/** A saved stat, or nothing if there is none that exists. */
export const savedStatSchema = statFilterTagSchema
  .transform(correctStatTag)
  .optional()
  .catch(undefined)

const statFilterSchema = z.object({
  tag: statFilterTagSchema,
  value: z.number().catch(0),
  isMax: zodBoolean(),
  disabled: zodBoolean(),
})

export type StatFilter = z.infer<typeof statFilterSchema>
export type StatFilters = StatFilter[]

const optConfigSchema = z.object({
  statFilters: zodReadableRows(statFilterSchema),
  maxBuildsToShow: zodNumericLiteralWithDefault(
    maxBuildsToShowList,
    maxBuildsToShowDefault
  ),
  /**
   * Read it with `getSecondStat`: `null` is the choice of none, and it is
   * missing for the default.
   */
  secondStat: z.union([z.null(), savedStatSchema]),

  levelLow: z.number().int().min(0).max(15).catch(discMaxLevel['S']),
  levelHigh: z.number().int().min(0).max(15).catch(discMaxLevel['S']),
  slot4: zodFilteredArray(discSlotToMainStatKeys['4'], [
    ...discSlotToMainStatKeys['4'],
  ]) as z.ZodType<DiscMainStatKey[]>,
  slot5: zodFilteredArray(discSlotToMainStatKeys['5'], [
    ...discSlotToMainStatKeys['5'],
  ]) as z.ZodType<DiscMainStatKey[]>,
  slot6: zodFilteredArray(discSlotToMainStatKeys['6'], [
    ...discSlotToMainStatKeys['6'],
  ]) as z.ZodType<DiscMainStatKey[]>,
  setFilter2: zodFilteredArray(allDiscSetKeys, []) as z.ZodType<DiscSetKey[]>,
  setFilter4: zodFilteredArray(allDiscSetKeys, []) as z.ZodType<DiscSetKey[]>,
  allowRainbow: zodBoolean(),
  useEquipped: zodBoolean(),

  optWengine: zodBoolean(),
  wlevelLow: z.number().int().min(0).max(60).catch(wengineMaxLevel),
  wlevelHigh: z.number().int().min(0).max(60).catch(wengineMaxLevel),
  wEngineTypes: zodFilteredArray(allSpecialtyKeys, []) as z.ZodType<
    SpecialtyKey[]
  >,
  useEquippedWengine: zodBoolean(),

  generatedBuildListId: z.string().optional().catch(undefined),
})

export type OptConfig = z.infer<typeof optConfigSchema>

export type FilterGroup = 'disc' | 'wengine' | 'statLimit' | 'buildLimit'
/** The second stat rules out no build, so it isn't a filter to reset. */
export type FilterField = Exclude<
  keyof OptConfig,
  'generatedBuildListId' | 'secondStat'
>

const filterGroups: Record<FilterField, FilterGroup> = {
  statFilters: 'statLimit',
  maxBuildsToShow: 'buildLimit',

  levelLow: 'disc',
  levelHigh: 'disc',
  slot4: 'disc',
  slot5: 'disc',
  slot6: 'disc',
  setFilter2: 'disc',
  setFilter4: 'disc',
  allowRainbow: 'disc',
  useEquipped: 'disc',

  optWengine: 'wengine',
  wlevelLow: 'wengine',
  wlevelHigh: 'wengine',
  wEngineTypes: 'wengine',
  useEquippedWengine: 'wengine',
}

const defaultSecondStat: StatFilterTag = { q: 'enerRegen', qt: 'final' }

/**
 * The stat that decides between equally good builds of a search for another
 * Agent's target. Nothing if the player wants none.
 */
export const getSecondStat = ({
  secondStat = defaultSecondStat,
}: Pick<OptConfig, 'secondStat'>) => secondStat ?? undefined

export const filterFields = (group: FilterGroup) =>
  (Object.keys(filterGroups) as FilterField[]).filter(
    (field) => filterGroups[field] === group
  )

export class OptConfigDataManager extends DataManager<
  string,
  'optConfigs',
  OptConfig,
  OptConfig
> {
  constructor(database: ZzzDatabase) {
    super(database, 'optConfigs')
  }
  override validate(obj: unknown): OptConfig | undefined {
    const result = optConfigSchema.safeParse(obj)
    if (!result.success) return undefined

    const {
      statFilters: rawStatFilters,
      generatedBuildListId: rawGeneratedBuildListId,
      secondStat,
      ...rest
    } = result.data

    // Validate statFilters with business logic
    const statFilters = rawStatFilters.map((statFilter) => {
      const { tag, value, isMax, disabled } = statFilter
      return {
        tag:
          correctStatTag(tag) ??
          correctStatTag({ ...tag, q: statFilterStatKeys[0] })!,
        value,
        isMax,
        disabled,
      }
    })

    // The next search would overwrite a saved build
    const generatedBuildListId = this.database.generatedBuildList.results(
      rawGeneratedBuildListId
    )
      ? rawGeneratedBuildListId
      : undefined

    return {
      ...rest,
      statFilters,
      // Settings with the default stay the same as those from before it existed.
      ...(secondStat !== undefined &&
        !(secondStat && shallowCompareObj(secondStat, defaultSecondStat)) && {
          secondStat,
        }),
      generatedBuildListId,
    }
  }
  new(data: Partial<OptConfig> = {}) {
    const id = this.generateKey()
    this.set(id, { ...initialOptConfig(), ...data })
    return id
  }
  duplicate(optConfigId: string): string {
    const optConfig = this.get(optConfigId)
    if (!optConfig) return ''
    return this.new(structuredClone(optConfig))
  }
  export(optConfigId: string): object {
    const optConfig = this.database.optConfigs.get(optConfigId)
    if (!optConfig) return {}
    const { useEquipped, useEquippedWengine, generatedBuildListId, ...rest } =
      optConfig
    return rest
  }
  import(data: object): string {
    const id = this.generateKey()
    if (!this.set(id, data)) return ''
    return id
  }
  newOrSetGeneratedBuildList(optConfigId: string, list: GeneratedBuildList) {
    const optConfig = this.get(optConfigId)
    if (!optConfig) {
      console.warn(`OptConfig not found for ID: ${optConfigId}`)
      return false
    }
    const lists = this.database.generatedBuildList
    const existing = lists.results(optConfig.generatedBuildListId)
    const id = existing ? optConfig.generatedBuildListId! : lists.generateKey()
    const validated = lists.validate(list)
    const result = validated && lists.toCache(validated, id)
    if (!result) return false

    // On the first run the list and its config link must both be durable
    // before readers see either change. A later run only replaces the list.
    const linked = existing
      ? undefined
      : { ...optConfig, generatedBuildListId: id }
    if (!this.database.isActive()) return false
    lists.saveStorageEntry(id, result)
    if (linked) {
      try {
        this.saveStorageEntry(optConfigId, linked)
      } catch (error) {
        lists.removeStorageEntry(id)
        throw error
      }
    }
    lists.publishSaved(id, result)
    if (linked) this.publishSaved(optConfigId, linked)
    return true
  }
}

export const initialOptConfig = (): OptConfig => optConfigSchema.parse({})

/** Disc rules that allow any set and main stat. */
export const anyDiscRules = () => {
  const { setFilter2, setFilter4, slot4, slot5, slot6 } = initialOptConfig()
  return { setFilter2, setFilter4, slot4, slot5, slot6 }
}

export function newStatFilterTag(q: StatFilterStatKey): StatFilterTag {
  return {
    q,
    qt: 'final',
  }
}

export function StatFilterTagToTag(tag: StatFilterTag): Tag {
  return {
    ...tag,
    et: 'own',
    sheet: 'agg',
  }
}
