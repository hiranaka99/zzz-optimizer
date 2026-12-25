import {
  zodBoolean,
  zodClampedNumber,
  zodEnum,
  zodEnumWithDefault,
} from '@genshin-optimizer/common/database'
import {
  deepFreeze,
  notEmpty,
  removeUndefinedFields,
} from '@genshin-optimizer/common/util'
import { correctConditionalValue } from '@genshin-optimizer/game-opt/engine/conditional-value'
import {
  type AttributeKey,
  allAttributeKeys,
  allBangbooKeys,
  allCharacterKeys,
  type BangbooKey,
  type BangbooLevelKey,
  bangbooMaxLevels,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type {
  DamageType,
  Dst,
  enemy,
  FormulaRef,
  own,
  Sheet,
  SpecificDmgTypeKey,
  Src,
} from '@genshin-optimizer/zzz/formula'
import {
  specificDmgTypeKeys as formulaSpecificDmgTypeKeys,
  isDamageRef,
  isMember,
  isSharedConditional,
  parseCombinedAbloomTarget,
  remielleSpecialSources,
} from '@genshin-optimizer/zzz/formula/persistence'
import { z } from 'zod'
import type { ZzzDatabase } from '../..'
import { DataManager } from '../DataManager'
import type { OptConfig } from './OptConfigDataManager'

export type critModeKey = 'avg' | 'crit' | 'nonCrit' | 'doubleCrit'
export const critModeKeys = ['avg', 'crit', 'nonCrit', 'doubleCrit'] as const

export type { FormulaRef, SpecificDmgTypeKey }

export const specificDmgTypeKeys: SpecificDmgTypeKey[] =
  formulaSpecificDmgTypeKeys

export const bonusStatQtKeys = ['combat', 'base', 'initial'] as const
export const bonusStatKeys: Array<keyof typeof own.final> = [
  'hp',
  'hp_',
  'def',
  'def_',
  'atk',
  'atk_',
  'dmg_',
  'enerRegen_',
  'crit_',
  'crit_dmg_',
  'laceration_dmg_',
  'anomProf',
  'impact',
  'impact_',
  'dazeInc_',
  'anomMas_',
  'anomMas',
  'pen_',
  'pen',
  'defIgn_',
  'resIgn_',
  'sheerForce',
  'sheer_dmg_',
  'sharp_dmg_',
] as const
export type BonusStatKey = (typeof bonusStatKeys)[number]

export const bonusStatDmgTypeIncStats = [
  'atk_',
  'dmg_',
  'crit_',
  'crit_dmg_',
] as const

export const enemyStatKeys: Array<keyof typeof enemy.common> = [
  'defRed_',
  'res_',
  'resRed_',
  'stun_',
  'unstun_',
  'anomBuildupRes_',
  'dazeRes_',
  'dazeInc_',
  'dazeRed_',
] as const

export type EnemyStatKey = (typeof enemyStatKeys)[number]

export type BonusStatDamageType = Exclude<
  DamageType,
  'elemental' | 'aftershock'
>
export const bonusStatDamageTypes: BonusStatDamageType[] = [
  'basic',
  'dash',
  'dodgeCounter',
  'special',
  'exSpecial',
  'chain',
  'ult',
  'entrySkill',
  'quickAssist',
  'defensiveAssist',
  'evasiveAssist',
  'assistFollowUp',
  'counterAssist',
  'anomaly',
  'disorder',
  'abloom',
  'vortex',
] as const

const enemyStatsSet = new Set(enemyStatKeys)
const attributes = new Set(allAttributeKeys)
const bonusStatsSet = new Set(bonusStatKeys)
const bonusStatQts = new Set(bonusStatQtKeys)
const damageTypeStats = new Set<BonusStatKey>(bonusStatDmgTypeIncStats)
const damageTypes = new Set(bonusStatDamageTypes)

export const conditionalSchema = z.object({
  sheet: z.string() as z.ZodType<Sheet>,
  src: z.string() as z.ZodType<Src>,
  dst: z.string().nullable() as z.ZodType<Dst>,
  condKey: z.string(),
  condValue: z.number(),
})

export type TeamConditional = z.infer<typeof conditionalSchema>

export type BonusStatTag = {
  q: BonusStatKey
  qt: (typeof bonusStatQtKeys)[number]
  attribute?: AttributeKey
  damageType1?: BonusStatDamageType
  damageType2?: 'aftershock' | 'abloom'
}

const bonusStatTagSchema = z.object({
  q: z.string(),
  qt: z.string(),
  attribute: z.string().optional(),
  damageType1: z.string().optional(),
  damageType2: z.literal('aftershock').or(z.literal('abloom')).optional(),
}) as z.ZodType<BonusStatTag>

const bonusStatSchema = z.object({
  tag: bonusStatTagSchema,
  value: z.number().catch(0),
  disabled: zodBoolean(),
})

export type TeamBonusStat = z.infer<typeof bonusStatSchema>

export type EnemyStatsTag = {
  q: EnemyStatKey
  attribute?: AttributeKey
}

const enemyStatsTagSchema = z.object({
  q: z.string(),
  attribute: z.string().optional(),
}) as z.ZodType<EnemyStatsTag>

const enemyStatSchema = z.object({
  tag: enemyStatsTagSchema,
  value: z.number().catch(0),
})

export type TeamEnemyStat = z.infer<typeof enemyStatSchema>

const formulaRefSchema = z
  .object({
    sheet: z.string(),
    name: z.string(),
    dim: z.string(),
    damageType1: z.string().optional(),
    damageType2: z.literal('aftershock').or(z.literal('abloom')).optional(),
    attribute: z.string().optional(),
  })
  .optional()

const optFrameSchema = z.object({
  ref: formulaRefSchema,
  multiplier: z.number().positive().catch(1),
  critMode: zodEnumWithDefault(critModeKeys, 'avg'),
  bonusStats: z.array(bonusStatSchema).catch([]),
  conditionals: z.array(conditionalSchema).catch([]),
  enemyStats: z.array(enemyStatSchema).catch([]),
  /** The name of the target, if this is its first entry. */
  description: z.string().optional().catch(undefined),
  /**
   * Whether the enemy is Stunned for this hit. Missing means the shared state,
   * from the conditionals of the first entry. That is all the first hit has.
   */
  stunned: z.boolean().optional().catch(undefined),
})

/** Zod persist shape. `ref` is untrusted until `validateFormulaRef`. */
type ParsedOptFrame = z.infer<typeof optFrameSchema>

/** An entry of the saved target list. Read the list with `getTeamTarget`. */
export type OptFrame = Omit<ParsedOptFrame, 'ref'> & {
  ref: FormulaRef | undefined
}

/** One hit of a target, or its stat */
export type TargetHit = {
  ref: FormulaRef
  count: number
  /**
   * Whether the enemy is Stunned for this hit. Missing means as in the shared
   * settings. If the hits of a target differ in it, all of them have it.
   */
  stunned?: boolean | undefined
}

/** How many hits a target can have. */
export const maxTargetHits = 10

export const maxTargetNameLength = 60

/** The name as it is saved. Without any text, there is none. */
export const correctTargetName = (name: string | undefined) =>
  name?.trim().slice(0, maxTargetNameLength).trim() || undefined

/** What every hit of a target is calculated with. The first entry holds it. */
export type TargetSettings = Pick<
  OptFrame,
  'critMode' | 'conditionals' | 'bonusStats' | 'enemyStats'
>

const teammateDatumSchema = z.object({
  characterKey: z.enum(allCharacterKeys),
  optConfigId: z.string().optional().catch(undefined),
  // Future: build inforamtion like buildId, buildTcId, etc.
})

export type TeammateDatum = z.infer<typeof teammateDatumSchema>

export const enemyPresetSchema = z.object({
  monsterId: z.number().int().positive(),
  variantId: z.number().int().positive(),
  /** The level that its DEF is for. Without one, it is that of level 60+. */
  level: z.number().int().positive().optional(),
})

/**
 * The enemy that the player picked. It only names the enemy: the squad's
 * values count, and this version may not know the preset.
 */
export type EnemyPreset = z.infer<typeof enemyPresetSchema>

const bangbooLevel = (key: BangbooLevelKey) => {
  const max = bangbooMaxLevels[key]
  return zodClampedNumber(1, max, max).transform(Math.floor)
}

const bangbooSchema = z.object({
  key: zodEnum(allBangbooKeys),
  level: bangbooLevel('level'),
  activeSkill: bangbooLevel('activeSkill'),
  additionalAbility: bangbooLevel('additionalAbility'),
  /**
   * The settings of its sheet for each Agent. Those of an Agent who left the
   * squad stay, in case they come back.
   */
  conditionals: z
    .array(
      conditionalSchema.pick({ src: true, condKey: true, condValue: true })
    )
    .catch([]),
})

/** The Bangboo of a squad. It belongs to the squad and not to an Agent. */
export type TeamBangboo = z.infer<typeof bangbooSchema>

const teamSchema = z.object({
  teammates: z.array(z.unknown()).catch([]),
  frames: z.array(optFrameSchema).catch([]),
  enemyDef: z.number().catch(953),
  enemyStunMultiplier: z.number().catch(150),
  enemyPreset: enemyPresetSchema.optional().catch(undefined),
  /**
   * Whose target the Agent's gear is for, if not for their own. It stays while
   * they aren't in the squad, so that it is back when they are.
   */
  targetAgent: z.enum(allCharacterKeys).optional().catch(undefined),
  bangboo: bangbooSchema.optional().catch(undefined),
})

const characterKeySet = new Set<string>(allCharacterKeys)

const knownTeamKeys = new Set([
  ...Object.keys(teamSchema.shape),
  'id',
  // Removed in #728; older squads should still drop it when loaded.
  'enemyLvl',
  '__proto__',
  'constructor',
  'prototype',
])

function unknownTeamFields(obj: unknown): Record<string, unknown> | undefined {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined
  let extra: Record<string, unknown> | undefined
  for (const [field, value] of Object.entries(obj)) {
    if (knownTeamKeys.has(field) || value === undefined) continue
    ;(extra ??= {})[field] = value
  }
  return extra
}

export type Team = Omit<z.infer<typeof teamSchema>, 'frames' | 'teammates'> & {
  teammates: TeammateDatum[]
  frames: OptFrame[]
}

export type TeamUpload = {
  team: Team
  /** Untrusted teammate keys left out because this version doesn't know them. */
  omittedTeammates: string[]
}

/** Everything that a squad stores about its enemy, except for conditionals. */
export type TeamEnemy = Pick<
  Team,
  'enemyDef' | 'enemyStunMultiplier' | 'enemyPreset'
> &
  Pick<TargetSettings, 'enemyStats'>

/**
 * The conditionals of an Agent's squad with some of them set to other values.
 * Works through the updates in order, and saves nothing.
 * @returns `conditionals` itself if nothing changes
 */
export function changeConditionals(
  teamKey: CharacterKey,
  conditionals: TeamConditional[],
  updates: readonly TeamConditional[]
): TeamConditional[] {
  const changed = [...conditionals]
  let same = true
  for (let { sheet, condKey, src, dst, condValue } of updates) {
    if (isSharedConditional(sheet, condKey)) {
      src = teamKey
      dst = null
    }
    const index = changed.findIndex(
      (c) =>
        c.sheet === sheet &&
        c.condKey === condKey &&
        c.src === src &&
        c.dst === dst
    )
    if ((changed[index]?.condValue ?? 0) === condValue) continue
    same = false
    const row = { sheet, src, dst, condKey, condValue }
    if (index < 0) changed.push(row)
    else changed[index] = row
  }
  return same ? conditionals : changed
}

export class TeamDataManager extends DataManager<
  CharacterKey,
  'teams',
  Team,
  Team
> {
  constructor(database: ZzzDatabase) {
    super(database, 'teams')
  }

  protected override isUnknownStored(value: unknown, id: CharacterKey) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      return false
    if (characterKeySet.has(id) || !id.trim()) return false
    const teammates = (value as { teammates?: unknown }).teammates
    return (
      Array.isArray(teammates) &&
      teammates.length > 0 &&
      typeof teammates[0] === 'object' &&
      teammates[0] !== null &&
      (teammates[0] as { characterKey?: unknown }).characterKey === id
    )
  }

  override validate(obj: unknown, key: CharacterKey): Team | undefined {
    return this.read(obj, key, (id) => !!this.database.optConfigs.get(id))?.team
  }

  /** Reads a squad from a file. Its settings are those of the file. */
  readUpload(
    row: unknown,
    key: CharacterKey,
    configs: ReadonlyMap<string, OptConfig>
  ): TeamUpload | undefined {
    return this.read(row, key, (id) => configs.has(id))
  }

  private read(
    obj: unknown,
    key: CharacterKey,
    hasConfig: (id: string) => boolean
  ): TeamUpload | undefined {
    const result = teamSchema.safeParse(obj)
    if (!result.success) return undefined

    const {
      teammates: rawTeammates,
      frames: rawFrames,
      enemyDef,
      enemyStunMultiplier,
      enemyPreset,
      targetAgent,
      bangboo,
    } = result.data

    const parsed = this.validateTeammates(rawTeammates, key, hasConfig)
    if (!parsed) return undefined

    const valid = rawFrames.map((frame) => this.validateOptFrame(frame, key))
    // The first entry isn't always the first hit, which brings its own state.
    const frames = withStunnedStates(valid, stunnedStates(valid, key), key)
    const extra = unknownTeamFields(obj)

    return {
      team: {
        teammates: parsed.teammates,
        frames,
        enemyDef,
        enemyStunMultiplier,
        ...(enemyPreset && { enemyPreset }),
        ...(targetAgent && targetAgent !== key && { targetAgent }),
        ...(bangboo && { bangboo: this.validateBangboo(bangboo) }),
        ...extra,
      },
      omittedTeammates: parsed.omittedTeammates,
    }
  }

  private validateTeammates(
    rawTeammates: unknown[],
    cacheKey: CharacterKey,
    hasConfig: (id: string) => boolean
  ): { teammates: TeammateDatum[]; omittedTeammates: string[] } | undefined {
    if (rawTeammates.length > 3) return undefined
    const first = teammateDatumSchema.safeParse(rawTeammates[0])
    if (!first.success || first.data.characterKey !== cacheKey) return undefined

    const seen = new Set<CharacterKey>()
    const seenOmitted = new Set<string>()
    const teammates: TeammateDatum[] = []
    const omittedTeammates: string[] = []

    for (let i = 0; i < rawTeammates.length; i++) {
      const parsed =
        i === 0 ? first : teammateDatumSchema.safeParse(rawTeammates[i])
      if (!parsed.success) {
        const raw = rawTeammates[i]
        const key =
          raw &&
          typeof raw === 'object' &&
          'characterKey' in raw &&
          typeof raw.characterKey === 'string' &&
          raw.characterKey.trim()
            ? raw.characterKey
            : undefined
        if (key && !seenOmitted.has(key)) {
          seenOmitted.add(key)
          omittedTeammates.push(key)
        }
        continue
      }

      const raw = parsed.data
      if (seen.has(raw.characterKey)) continue
      seen.add(raw.characterKey)

      const optConfigId =
        raw.optConfigId && hasConfig(raw.optConfigId)
          ? raw.optConfigId
          : undefined

      teammates.push({
        characterKey: raw.characterKey,
        optConfigId,
      })
    }

    return { teammates, omittedTeammates }
  }

  private validateOptFrame(
    raw: ParsedOptFrame,
    teamKey: CharacterKey
  ): OptFrame {
    const {
      ref: rawRef,
      multiplier,
      critMode,
      bonusStats: rawBonusStats,
      conditionals: rawConditionals,
      enemyStats: rawEnemyStats,
      description,
      stunned,
    } = raw

    const ref =
      this.database.validateFormulaRef(rawRef) ??
      parseCombinedAbloomTarget(rawRef, teamKey)
    const bonusStats = this.validateBonusStats(rawBonusStats)
    const conditionals = this.validateConditionals(rawConditionals, teamKey)
    const enemyStats = this.validateEnemyStats(rawEnemyStats)

    return {
      ref,
      multiplier,
      critMode,
      bonusStats,
      conditionals,
      enemyStats,
      description: correctTargetName(description),
      ...(stunned !== undefined && { stunned }),
    }
  }

  private validateBangboo({
    conditionals,
    ...bangboo
  }: TeamBangboo): TeamBangboo {
    const getConditional = this.database.conditionalLookup
    const seen = new Set<string>()
    return {
      ...bangboo,
      conditionals: conditionals.flatMap(({ src, condKey, condValue }) => {
        if (!condValue || !isMember(src)) return []
        // Until the catalog is there, only the shape can be checked.
        if (!getConditional) return [{ src, condKey, condValue }]
        const cond = getConditional(bangboo.key, condKey)
        const id = `${src}:${condKey}`
        if (!cond || seen.has(id)) return []
        seen.add(id)
        condValue = correctConditionalValue(cond, condValue)
        return condValue ? [{ src, condKey, condValue }] : []
      }),
    }
  }

  private validateEnemyStats(rawEnemyStats: TeamEnemyStat[]): TeamEnemyStat[] {
    return rawEnemyStats
      .map(({ tag, value }) => {
        const { q } = tag
        if (!enemyStatsSet.has(q)) return undefined

        let { attribute } = tag
        if (attribute && !attributes.has(attribute)) attribute = undefined

        return {
          tag: removeUndefinedFields({
            q,
            attribute,
          }) as EnemyStatsTag,
          value,
        }
      })
      .filter(notEmpty)
  }

  private validateConditionals(
    rawConditionals: TeamConditional[],
    teamKey: CharacterKey
  ): TeamConditional[] {
    const getConditional = this.database.conditionalLookup
    // Keep candidate rows in order. Only the catalog knows which list
    // choices are valid, so deduplicating now could discard a later valid one.
    if (!getConditional)
      return rawConditionals.filter(
        ({ condValue, src, dst }) =>
          condValue && isMember(src) && (dst === null || isMember(dst))
      )
    const seen = new Set<string>()
    const rows = rawConditionals
      .map(({ sheet, condKey, src, dst, condValue }) => {
        if (!condValue) return undefined
        if (!isMember(src) || !(dst === null || isMember(dst))) return undefined
        const cond = getConditional(sheet, condKey)
        if (!cond) return undefined
        // A saved choice identifies an option. Clamping an unknown index
        // could silently enable a different effect (e.g. Ultimate Abloom).
        if (
          cond.type === 'list' &&
          (!Number.isInteger(condValue) ||
            condValue < 1 ||
            condValue > cond.list.length)
        ) {
          // Unset means entry. Never turn an unknown source into a full store.
          if (sheet !== 'Remielle' || condKey !== 'm6SpecialVoidflares')
            return undefined
          condValue = remielleSpecialSources.indexOf('spent')
        }

        // Collapse saved rows from different squad members into one toggle.
        if (isSharedConditional(sheet, condKey)) {
          src = teamKey
          dst = null
        }
        // Direct Strike was once saved for one squad member, usually the main
        // Agent. The sheet now works out the Vanguard, so it has no target.
        if (sheet === 'Seed' && condKey === 'directStrike') dst = null
        const hash = `${sheet}:${condKey}:${src}:${dst}`
        if (seen.has(hash)) return undefined
        seen.add(hash)

        return {
          sheet,
          src,
          dst,
          condKey,
          condValue: correctConditionalValue(cond, condValue),
        }
      })
      .filter(notEmpty)

    // ZZZ 3.4 char_Remielle_gen.json M4. Leaving Phase Flow cannot
    // restore a canceled refill, including after reloading the frame.
    const remielle = (name: string) =>
      rows.find(
        (row) =>
          row.sheet === 'Remielle' &&
          row.src === 'Remielle' &&
          row.condKey === name &&
          row.dst === null
      )
    const source = remielle('m6SpecialVoidflares')
    if (
      source &&
      remielleSpecialSources[source.condValue] === 'refill' &&
      remielle('phaseFlow')
    )
      source.condValue = remielleSpecialSources.indexOf('spent')
    return rows
  }

  private validateBonusStats(rawBonusStats: TeamBonusStat[]): TeamBonusStat[] {
    return rawBonusStats
      .map(({ tag, value, disabled }) => {
        const { q, qt } = tag
        if (!bonusStatsSet.has(q) || !bonusStatQts.has(qt)) return undefined

        let { attribute, damageType1, damageType2 } = tag

        if (
          q !== 'dmg_' &&
          q !== 'sheer_dmg_' &&
          q !== 'resIgn_' &&
          q !== 'sharp_dmg_'
        )
          attribute = undefined
        if (attribute && !attributes.has(attribute)) attribute = undefined

        if (
          !damageTypeStats.has(q) ||
          (damageType1 && !damageTypes.has(damageType1))
        )
          damageType1 = undefined

        if (q !== 'dmg_' && q !== 'crit_dmg_') damageType2 = undefined
        if (
          damageType2 &&
          damageType2 !== 'aftershock' &&
          damageType2 !== 'abloom'
        )
          damageType2 = undefined

        return {
          tag: removeUndefinedFields({
            q,
            qt,
            attribute,
            damageType1,
            damageType2,
          }) as BonusStatTag,
          value,
          disabled,
        }
      })
      .filter(notEmpty)
  }

  override toStorageKey(key: string): string {
    return `${this.goKeySingle}_${key}`
  }
  override toCacheKey(key: string): CharacterKey {
    return key.split(`${this.goKeySingle}_`)[1] as CharacterKey
  }

  override set(
    key: CharacterKey,
    valueOrFunc: Partial<Team> | ((v: Team) => Partial<Team> | void | false),
    notify = true
  ): boolean {
    if (!this.data[key]) {
      const base = initialTeam(key)
      const value =
        typeof valueOrFunc === 'function'
          ? (valueOrFunc(structuredClone(base)) ?? base)
          : valueOrFunc
      if (value === false) return false
      return super.set(key, { ...base, ...value }, notify)
    }
    return super.set(key, valueOrFunc, notify)
  }

  getOrCreate(key: CharacterKey): Team {
    if (!this.get(key)) {
      this.setNeeded(key, initialTeam(key))
    }
    return this.get(key) as Team
  }

  setConditional(
    teamKey: CharacterKey,
    sheet: Sheet,
    condKey: string,
    src: Src,
    dst: Dst,
    condValue: number
  ) {
    return this.setConditionals(teamKey, [
      { sheet, condKey, src, dst, condValue },
    ])
  }

  /** Validate and publish only the final settings, including legacy destination clears. */
  setConditionals(teamKey: CharacterKey, updates: readonly TeamConditional[]) {
    return this.setTargetSettings(teamKey, (settings) => {
      const conditionals = changeConditionals(
        teamKey,
        settings.conditionals,
        updates
      )
      return conditionals !== settings.conditionals && { conditionals }
    })
  }

  setBonusStat(
    teamKey: CharacterKey,
    tag: BonusStatTag,
    value: number | null,
    disabled: boolean,
    index = -1
  ) {
    return this.setTargetSettings(teamKey, (settings) => {
      const bonusStats = [...settings.bonusStats]
      if (index === -1 && value !== null) {
        bonusStats.push({ tag, value, disabled })
      } else if (value === null && index >= 0 && index < bonusStats.length) {
        bonusStats.splice(index, 1)
      } else if (value !== null && index >= 0 && index < bonusStats.length) {
        bonusStats[index] = { tag, value, disabled }
      } else {
        return false
      }
      return { bonusStats }
    })
  }

  setEnemyStat(
    teamKey: CharacterKey,
    tag: EnemyStatsTag,
    value: number | null,
    index = -1
  ) {
    return this.setTargetSettings(teamKey, (settings) => {
      const enemyStats = [...settings.enemyStats]
      if (index === -1 && value !== null) {
        enemyStats.push({ tag, value })
      } else if (value === null && index >= 0 && index < enemyStats.length) {
        enemyStats.splice(index, 1)
      } else if (value !== null && index >= 0 && index < enemyStats.length) {
        enemyStats[index] = { tag, value }
      } else {
        return false
      }
      return { enemyStats }
    })
  }

  /** Replaces the whole enemy in one write, such as to pick one or to undo. */
  setEnemy(teamKey: CharacterKey, enemy: TeamEnemy) {
    const { enemyDef, enemyStunMultiplier, enemyPreset, enemyStats } = enemy
    return this.set(teamKey, (team) => ({
      enemyDef,
      enemyStunMultiplier,
      enemyPreset,
      frames: patchFrame0(team, { enemyStats }),
    }))
  }

  /** Another Bangboo starts at its highest levels, without any settings. */
  setBangboo(teamKey: CharacterKey, key: BangbooKey | null) {
    return this.set(
      teamKey,
      ({ bangboo }) =>
        key !== (bangboo?.key ?? null) && {
          bangboo: key
            ? { key, ...bangbooMaxLevels, conditionals: [] }
            : undefined,
        }
    )
  }

  setBangbooLevels(
    teamKey: CharacterKey,
    levels: Partial<Record<BangbooLevelKey, number>>
  ) {
    return this.set(
      teamKey,
      ({ bangboo }) => !!bangboo && { bangboo: { ...bangboo, ...levels } }
    )
  }

  /** Changes a setting of the Bangboo's sheet for one Agent. 0 removes it. */
  setBangbooConditional(
    teamKey: CharacterKey,
    src: CharacterKey,
    condKey: string,
    condValue: number
  ) {
    return this.set(teamKey, ({ bangboo }) => {
      if (!bangboo) return false
      const conditionals = [...bangboo.conditionals]
      const index = conditionals.findIndex(
        (row) => row.src === src && row.condKey === condKey
      )
      if ((conditionals[index]?.condValue ?? 0) === condValue) return false
      const row = { src, condKey, condValue }
      if (index < 0) conditionals.push(row)
      else conditionals[index] = row
      return { bangboo: { ...bangboo, conditionals } }
    })
  }

  /**
   * Chooses whose target the gear is for. The squad's own target stays saved,
   * and is used again without an Agent.
   */
  setTargetAgent(teamKey: CharacterKey, targetAgent: CharacterKey | undefined) {
    return this.set(teamKey, { targetAgent })
  }

  /**
   * Changes settings that every hit of the target shares. All writes of them,
   * except for `setEnemy`, go through here.
   */
  setTargetSettings(
    teamKey: CharacterKey,
    update:
      | Partial<TargetSettings>
      | ((settings: TargetSettings) => Partial<TargetSettings> | false)
  ) {
    return this.set(teamKey, (team) => {
      const patch =
        typeof update === 'function' ? update(getTeamFrame0(team)) : update
      return patch && { frames: patchFrame0(team, patch) }
    })
  }

  /**
   * Replaces the hits of the target. The shared settings and the name stay as
   * they are, whichever hit comes first, except that the settings take its
   * Stunned state. Nothing changes if a new hit or count is invalid, or if the
   * hits can't be added up.
   */
  setTargetHits(
    teamKey: CharacterKey,
    update:
      | readonly TargetHit[]
      | ((hits: readonly TargetHit[]) => readonly TargetHit[] | false)
  ) {
    return this.set(teamKey, (team) => {
      const hits =
        typeof update === 'function' ? update(getTeamTarget(team).hits) : update
      const frames = hits !== false && this.framesOfHits(team, hits)
      return frames && { frames }
    })
  }

  private framesOfHits(
    team: Team,
    hits: readonly TargetHit[]
  ): OptFrame[] | false {
    if (!canCombine(hits)) return false
    const frames: OptFrame[] = []
    for (const { ref: raw, count } of hits) {
      const ref = this.validTargetRef(raw)
      if (!ref || !(count > 0) || !Number.isFinite(count)) return false
      // The first place in the list holds the settings and the name, whatever
      // its hit is.
      const frame = team.frames[frames.length] ?? emptyFrame()
      frames.push({ ...frame, ref, multiplier: count })
    }
    if (!frames.length) return [{ ...getTeamFrame0(team), ref: undefined }]
    const key = getMainCharacterKey(team)
    const shared = isEnemyStunned(getTeamFrame0(team).conditionals, key)
    const states = hits.map(({ stunned = shared }) => stunned)
    return withStunnedStates(frames, states, key)
  }

  /**
   * Chooses the first hit. Other hits and the count stay. To change a hit, use
   * `setTargetHits`.
   *
   * A target with one hit keeps its name without showing it, for when the
   * player adds another hit. Choosing another hit instead makes it another
   * target, so then the name goes.
   */
  setTargetHit(teamKey: CharacterKey, ref: FormulaRef) {
    return this.set(teamKey, (team) => {
      const [first, ...others] = getTeamTarget(team).hits
      const frames = this.framesOfHits(team, [
        { count: first?.count ?? 1, ref },
        ...others,
      ])
      if (!frames) return false
      const replaced =
        first && (first.ref.sheet !== ref.sheet || first.ref.name !== ref.name)
      if (replaced && !others.length) frames[0].description = undefined
      return { frames }
    })
  }

  /** Names the target. An empty name removes it. */
  setTargetName(teamKey: CharacterKey, name: string) {
    return this.set(teamKey, (team) => ({
      frames: patchFrame0(team, { description: correctTargetName(name) }),
    }))
  }

  private validTargetRef(raw: FormulaRef): FormulaRef | undefined {
    const ref = this.database.validateFormulaRef(raw)
    if (!ref)
      console.error('[zzz-db] rejected invalid opt target', { ref: raw })
    return ref
  }

  setTeammateOptConfigId(
    teamKey: CharacterKey,
    characterKey: CharacterKey,
    optConfigId: string
  ) {
    this.set(teamKey, (team) => ({
      teammates: team.teammates.map((t) =>
        t.characterKey === characterKey ? { ...t, optConfigId } : t
      ),
    }))
  }

  /** UI picker index 0–1 maps to teammates slots [1] and [2]. */
  setTeammate(
    teamKey: CharacterKey,
    teammate: CharacterKey | null,
    uiPickerIndex?: number
  ) {
    this.set(teamKey, (team) => {
      const slotIndex =
        uiPickerIndex === undefined
          ? team.teammates.findIndex((t) => t.characterKey === teammate)
          : uiPickerIndex + 1

      if (slotIndex < 1) return false

      const teammates = [...team.teammates]

      if (teammate === null && slotIndex > 0 && slotIndex < teammates.length) {
        teammates.splice(slotIndex, 1)
      } else if (teammate !== null) {
        const existing = teammates.find((t) => t.characterKey === teammate)
        if (existing && teammates.indexOf(existing) !== slotIndex) {
          teammates.splice(teammates.indexOf(existing), 1)
        }
        if (slotIndex < teammates.length) {
          teammates[slotIndex] = {
            ...teammates[slotIndex],
            characterKey: teammate,
          }
        } else if (teammates.length < 3) {
          teammates.push({ characterKey: teammate })
        }
      }

      return { teammates }
    })
  }
}

/** What a target is calculated with until the player changes it */
export const defaultTargetSettings: Readonly<TargetSettings> = {
  critMode: 'avg',
  bonusStats: [],
  conditionals: [],
  enemyStats: [],
}

const emptyFrame = (): OptFrame => ({
  ref: undefined,
  multiplier: 1,
  ...structuredClone(defaultTargetSettings),
})

/** Holds the shared settings, also while no target is chosen. */
function getTeamFrame0(team: Team): OptFrame {
  return team.frames[0] ?? emptyFrame()
}

/** Shared settings only change the Stunned state of the first hit. */
function patchFrame0(team: Team, patch: Partial<OptFrame>): OptFrame[] {
  const key = getMainCharacterKey(team)
  const frames = [{ ...getTeamFrame0(team), ...patch }, ...team.frames.slice(1)]
  const states = stunnedStates(team.frames, key)
  states[firstHit(frames)] = isEnemyStunned(frames[0].conditionals, key)
  return withStunnedStates(frames, states, key)
}

/** Whether a conditional is **Enemy is Stunned** */
export const isStunnedConditional = ({
  sheet,
  condKey,
}: Pick<TeamConditional, 'sheet' | 'condKey'>) =>
  sheet === 'enemy' && condKey === 'isStunned'

/** Whether **Enemy is Stunned** is on for the Agent that the squad is for */
export const isEnemyStunned = (
  conditionals: readonly TeamConditional[],
  key: CharacterKey
) =>
  conditionals.some(
    (row) => isStunnedConditional(row) && row.src === key && !!row.condValue
  )

/** The same conditionals with **Enemy is Stunned** switched on or off */
export const withEnemyStunned = (
  conditionals: TeamConditional[],
  stunned: boolean,
  key: CharacterKey
): TeamConditional[] =>
  isEnemyStunned(conditionals, key) === stunned
    ? conditionals
    : [
        ...conditionals.filter((row) => !isStunnedConditional(row)),
        ...(stunned
          ? [
              {
                sheet: 'enemy',
                src: key,
                dst: null,
                condKey: 'isStunned',
                condValue: 1,
              } as const,
            ]
          : []),
      ]

/**
 * The places of the entries that are the target's hits. The others are hits that
 * no longer exist, or that can't be added up. Only an edited file has the latter.
 */
function hitPlaces(frames: readonly OptFrame[]): number[] {
  const hits = frames.flatMap(({ ref }, place) => (ref ? [{ ref, place }] : []))
  const damage = hits.filter(({ ref }) => isDamageRef(ref))
  const counted = canCombine(hits)
    ? hits
    : damage.length
      ? damage.slice(0, maxTargetHits)
      : hits.slice(0, 1)
  return counted.map(({ place }) => place)
}

/** The place of the first hit, whose Stunned state is the shared one */
const firstHit = (frames: readonly OptFrame[]) => hitPlaces(frames)[0] ?? 0

/** Whether the enemy is Stunned for each entry of a saved list */
function stunnedStates(frames: readonly OptFrame[], key: CharacterKey) {
  const shared = !!frames[0] && isEnemyStunned(frames[0].conditionals, key)
  return frames.map(({ stunned = shared }, i) => (i ? stunned : shared))
}

/**
 * Saves whether the enemy is Stunned for each entry. All writes of it go through
 * here: the shared conditional holds the state of the first hit, and any other
 * hit has its own only if it differs from that.
 */
function withStunnedStates(
  frames: OptFrame[],
  states: readonly boolean[],
  key: CharacterKey
): OptFrame[] {
  const first = firstHit(frames)
  const shared = states[first]
  return frames.map(({ stunned: _, ...frame }, i) => ({
    ...frame,
    ...(!i && {
      conditionals: withEnemyStunned(frame.conditionals, shared, key),
    }),
    ...(i && i !== first && states[i] !== shared && { stunned: states[i] }),
  }))
}

/** The target of a squad, as it is saved. Everything reads it from here. */
export type TeamTarget = {
  /**
   * Whose target is used instead of this one: always their own, whatever they
   * use themselves. Missing for the squad's own target.
   */
  agent?: CharacterKey
  /** What the player calls it. Only shown for several hits. */
  name?: string
  /** Empty while the player hasn't chosen a target. */
  hits: TargetHit[]
  settings: TargetSettings
}

/** Several hits are added up, which needs them all to be DMG. */
const canCombine = (hits: readonly Pick<TargetHit, 'ref'>[]) =>
  hits.length <= 1 ||
  (hits.length <= maxTargetHits && hits.every(({ ref }) => isDamageRef(ref)))

export function getTeamTarget(team: Team): TeamTarget {
  const {
    critMode,
    conditionals,
    bonusStats,
    enemyStats,
    description: name,
  } = getTeamFrame0(team)
  const key = getMainCharacterKey(team)
  const states = stunnedStates(team.frames, key)
  const hits = hitPlaces(team.frames).map((place) => {
    const { ref, multiplier } = team.frames[place]
    return { ref: ref!, count: multiplier, stunned: states[place] }
  })
  const shared = isEnemyStunned(conditionals, key)
  const differ =
    hits.length > 1 && hits.some(({ stunned }) => stunned !== shared)
  return {
    ...(team.targetAgent && { agent: team.targetAgent }),
    ...(name && { name }),
    hits: differ ? hits : hits.map(({ stunned: _, ...hit }) => hit),
    settings: { critMode, conditionals, bonusStats, enemyStats },
  }
}

/**
 * How many of several saved hits the target is without, as this version
 * doesn't know them. Saving the hits again drops them for good.
 */
export const missingTargetHits = (team: Team) =>
  team.frames.length > 1
    ? team.frames.length - getTeamTarget(team).hits.length
    : 0

/**
 * What to add up for the total of these hits. One hit counts once, whatever its
 * count. Targets with the same total have the same result here: several hits
 * get a fixed order, as another one could round the total differently.
 */
export function countedHits<T extends CountedHit>(hits: readonly T[]): T[] {
  if (hits.length <= 1) return hits.map((hit) => ({ ...hit, count: 1 }))
  const rows = hits.map((hit) => ({ hit, key: hitKey(hit) }))
  rows.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  return rows.map(({ hit }) => hit)
}

type CountedHit = Pick<TargetHit, 'count' | 'stunned'> & {
  ref?: FormulaRef | undefined
}

// Has everything of a hit that its share of the total depends on.
const hitKey = ({ ref, count, stunned }: CountedHit) =>
  JSON.stringify([
    ref?.sheet,
    ref?.name,
    ref?.dim,
    ref?.damageType1,
    ref?.damageType2,
    ref?.attribute,
    count,
    // Hits with the same state keep the order from before they could differ.
    ...(stunned === undefined ? [] : [stunned]),
  ])

/** Whether a target has hits with a Stunned enemy and others without */
export const stunnedStatesDiffer = (
  hits: readonly Pick<TargetHit, 'stunned'>[]
) => hits.some(({ stunned }) => stunned !== undefined)

/**
 * For how many hits of a target the enemy is Stunned
 * @param shared The state of the hits that don't say so themselves
 */
export const countStunned = (
  hits: readonly Pick<TargetHit, 'stunned'>[],
  shared: boolean
) => hits.filter(({ stunned = shared }) => stunned).length

/** Saved rows are never changed in place, so this stays as it is. */
export function getTeamEnemy(team: Team): TeamEnemy {
  const { enemyDef, enemyStunMultiplier, enemyPreset } = team
  const { enemyStats } = getTeamTarget(team).settings
  return { enemyDef, enemyStunMultiplier, enemyPreset, enemyStats }
}

export function initialTeam(mainKey: CharacterKey): Team {
  return {
    teammates: [{ characterKey: mainKey, optConfigId: undefined }],
    frames: [emptyFrame()],
    enemyDef: 953,
    enemyStunMultiplier: 150,
  }
}

const defaultTeams = new Map<CharacterKey, Team>()

/**
 * Stable read-only default squad for an Agent who has no saved squad yet, so
 * viewing their page doesn't have to write a default record to storage.
 */
export function defaultTeam(mainKey: CharacterKey): Team {
  let team = defaultTeams.get(mainKey)
  if (!team) {
    team = deepFreeze(initialTeam(mainKey), 6)
    defaultTeams.set(mainKey, team)
  }
  return team
}

// for the current implementation, the opt is only for the first/main character
export function getMainCharacterKey(team: Team): CharacterKey {
  return team.teammates[0].characterKey
}
export function getMainCharacterOptConfigId(team: Team): string | undefined {
  return team.teammates[0].optConfigId
}

export function findTeammate(
  team: Pick<Team, 'teammates'>,
  characterKey: CharacterKey
): TeammateDatum | undefined {
  return team.teammates.find((t) => t.characterKey === characterKey)
}

export function getTeamOptConfigId(
  team: Team,
  characterKey: CharacterKey
): string | undefined {
  return findTeammate(team, characterKey)?.optConfigId
}

export function teamCharacterKeys(team: Team): CharacterKey[] {
  return team.teammates.map((t) => t.characterKey)
}

export function newBonusStatTag(q: BonusStatKey): BonusStatTag {
  return {
    q,
    qt: 'combat',
  }
}
export function newEnemyStatTag(q: EnemyStatKey): EnemyStatsTag {
  return {
    q,
  }
}
