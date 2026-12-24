import {
  zodBoolean,
  zodEnumWithDefault,
} from '@genshin-optimizer/common/database'
import {
  notEmpty,
  removeUndefinedFields,
  shallowCompareObj,
} from '@genshin-optimizer/common/util'
import { correctConditionalValue } from '@genshin-optimizer/game-opt/engine/conditional-value'
import {
  type AttributeKey,
  allAttributeKeys,
  allCharacterKeys,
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
  isMember,
  isSharedConditional,
  parseCombinedAbloomTarget,
  remielleSpecialSources,
} from '@genshin-optimizer/zzz/formula/persistence'
import { z } from 'zod'
import type { ZzzDatabase } from '../..'
import { DataManager } from '../DataManager'
import { defaultOptConfig, type OptConfig } from './OptConfigDataManager'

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
  description: z.string().optional(),
})

/** Zod persist shape. `ref` is untrusted until `validateFormulaRef`. */
type ParsedOptFrame = z.infer<typeof optFrameSchema>

export type OptFrame = Omit<ParsedOptFrame, 'ref'> & {
  ref: FormulaRef | undefined
}

const teammateDatumSchema = z.object({
  characterKey: z.enum(allCharacterKeys),
  optConfigId: z.string().optional(),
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

const teamSchema = z.object({
  teammates: z.array(teammateDatumSchema).catch([]),
  frames: z.array(optFrameSchema).catch([]),
  enemyDef: z.number().catch(953),
  enemyStunMultiplier: z.number().catch(150),
  enemyPreset: enemyPresetSchema.optional().catch(undefined),
})

export type Team = Omit<z.infer<typeof teamSchema>, 'frames'> & {
  frames: OptFrame[]
}

/** Everything that a squad stores about its enemy, except for conditionals. */
export type TeamEnemy = Pick<
  Team,
  'enemyDef' | 'enemyStunMultiplier' | 'enemyPreset'
> &
  Pick<OptFrame, 'enemyStats'>

export class TeamDataManager extends DataManager<
  CharacterKey,
  'teams',
  Team,
  Team
> {
  constructor(database: ZzzDatabase) {
    super(database, 'teams')
  }

  override validate(obj: unknown, key: CharacterKey): Team | undefined {
    const result = teamSchema.safeParse(obj)
    if (!result.success) return undefined

    const {
      teammates: rawTeammates,
      frames: rawFrames,
      enemyDef,
      enemyStunMultiplier,
      enemyPreset,
    } = result.data

    const teammates = this.validateTeammates(rawTeammates, key)
    if (!teammates) return undefined

    const frames = rawFrames.map((frame) => this.validateOptFrame(frame, key))

    return {
      teammates,
      frames,
      enemyDef,
      enemyStunMultiplier,
      ...(enemyPreset && { enemyPreset }),
    }
  }

  /** Reads a squad from a file. Its settings are those of the file. */
  readUpload(
    row: unknown,
    key: CharacterKey,
    configs: ReadonlyMap<string, OptConfig>
  ): Team | undefined {
    const team = this.validate(row, key)
    const parsed = teamSchema.safeParse(row)
    if (!team || !parsed.success) return undefined
    const teammates = team.teammates.map(({ characterKey }) => {
      const id = findTeammate(parsed.data, characterKey)?.optConfigId
      return {
        characterKey,
        optConfigId: id && configs.has(id) ? id : undefined,
      }
    })
    return { ...team, teammates }
  }

  private validateTeammates(
    rawTeammates: TeammateDatum[],
    cacheKey: CharacterKey
  ): TeammateDatum[] | undefined {
    if (rawTeammates.length > 3) return undefined
    if (rawTeammates[0]?.characterKey !== cacheKey) return undefined

    const seen = new Set<CharacterKey>()
    const teammates: TeammateDatum[] = []

    for (const raw of rawTeammates) {
      if (seen.has(raw.characterKey)) continue
      seen.add(raw.characterKey)

      const optConfigId =
        raw.optConfigId && this.database.optConfigs.get(raw.optConfigId)
          ? raw.optConfigId
          : undefined

      teammates.push({
        characterKey: raw.characterKey,
        optConfigId,
      })
    }

    return teammates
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
      description,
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

  getOrCreate(key: CharacterKey): Team {
    if (!this.get(key)) {
      this.setNeeded(key, initialTeam(key))
    }
    return this.get(key) as Team
  }

  setFrameConditional(
    teamKey: CharacterKey,
    frameIndex: number,
    sheet: Sheet,
    condKey: string,
    src: Src,
    dst: Dst,
    condValue: number
  ) {
    this.setFrameConditionals(teamKey, frameIndex, [
      { sheet, condKey, src, dst, condValue },
    ])
  }

  /** Validate and publish only the final frame, including legacy destination clears. */
  setFrameConditionals(
    teamKey: CharacterKey,
    frameIndex: number,
    updates: readonly TeamConditional[]
  ) {
    this.set(teamKey, (team) => {
      const frame = team.frames[frameIndex]
      if (!frame) return false
      const conditionals = [...frame.conditionals]
      let changed = false
      for (let { sheet, condKey, src, dst, condValue } of updates) {
        if (isSharedConditional(sheet, condKey)) {
          src = teamKey
          dst = null
        }
        const index = conditionals.findIndex(
          (c) =>
            c.sheet === sheet &&
            c.condKey === condKey &&
            c.src === src &&
            c.dst === dst
        )
        if ((conditionals[index]?.condValue ?? 0) === condValue) continue
        changed = true
        const row = { sheet, src, dst, condKey, condValue }
        if (index < 0) conditionals.push(row)
        else conditionals[index] = row
      }
      if (!changed) return false
      const frames = [...team.frames]
      frames[frameIndex] = { ...frame, conditionals }
      return { frames }
    })
  }

  setFrameBonusStat(
    teamKey: CharacterKey,
    frameIndex: number,
    tag: BonusStatTag,
    value: number | null,
    disabled: boolean,
    index = -1
  ) {
    this.set(teamKey, (team) => {
      const frames = [...team.frames]
      const frame = frames[frameIndex]
      if (!frame) return false

      const bonusStats = [...frame.bonusStats]
      if (index === -1 && value !== null) {
        bonusStats.push({ tag, value, disabled })
      } else if (value === null && index >= 0 && index < bonusStats.length) {
        bonusStats.splice(index, 1)
      } else if (value !== null && index >= 0 && index < bonusStats.length) {
        bonusStats[index].value = value
        bonusStats[index].tag = tag
        bonusStats[index].disabled = disabled
      }
      frames[frameIndex] = { ...frame, bonusStats }
      return { frames }
    })
  }

  setFrameEnemyStat(
    teamKey: CharacterKey,
    frameIndex: number,
    tag: EnemyStatsTag,
    value: number | null,
    index?: number
  ) {
    this.set(teamKey, (team) => {
      const frames = [...team.frames]
      const frame = frames[frameIndex]
      if (!frame) return false

      const statIndex =
        index ??
        frame.enemyStats.findIndex((s) => shallowCompareObj(s.tag, tag))
      const enemyStats = [...frame.enemyStats]
      if (statIndex === -1 && value !== null) {
        enemyStats.push({ tag, value })
      } else if (
        value === null &&
        statIndex >= 0 &&
        statIndex < enemyStats.length
      ) {
        enemyStats.splice(statIndex, 1)
      } else if (
        value !== null &&
        statIndex >= 0 &&
        statIndex < enemyStats.length
      ) {
        enemyStats[statIndex].value = value
        enemyStats[statIndex].tag = tag
      }
      frames[frameIndex] = { ...frame, enemyStats }
      return { frames }
    })
  }

  /** Replaces the whole enemy in one write, such as to pick one or to undo. */
  setEnemy(teamKey: CharacterKey, enemy: TeamEnemy) {
    const { enemyDef, enemyStunMultiplier, enemyPreset, enemyStats } = enemy
    return this.set(teamKey, (team) => {
      const frames = [...team.frames]
      frames[0] = { ...getTeamFrame0(team), enemyStats }
      return { enemyDef, enemyStunMultiplier, enemyPreset, frames }
    })
  }

  setFrame0(
    teamKey: CharacterKey,
    update: Partial<OptFrame> | ((frame: OptFrame) => Partial<OptFrame> | false)
  ) {
    this.set(teamKey, (team) => {
      const frame0 = getTeamFrame0(team)
      const patch = typeof update === 'function' ? update(frame0) : update
      if (patch === false) return false
      let nextPatch = patch
      if ('ref' in patch) {
        const sanitized = patch.ref
          ? this.database.validateFormulaRef(patch.ref)
          : undefined
        if (patch.ref && !sanitized) {
          console.error('[zzz-db] setFrame0: rejected invalid opt target', {
            ref: patch.ref,
          })
          return false
        }
        nextPatch = { ...patch, ref: sanitized }
      }
      const frames = [...team.frames]
      frames[0] = { ...frame0, ...nextPatch }
      return { frames }
    })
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

  /** Start the filters of the Agent that this squad is for. */
  createOptConfig(key: CharacterKey) {
    const team = this.get(key)
    if (!team) return
    const { optConfigs } = this.database
    const optConfigId = optConfigs.generateKey()
    optConfigs.setNeeded(optConfigId, defaultOptConfig(key))
    this.setNeeded(key, {
      ...team,
      teammates: team.teammates.map((t) =>
        t.characterKey === key ? { ...t, optConfigId } : t
      ),
    })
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

const emptyFrame0 = (): OptFrame => ({
  ref: undefined,
  multiplier: 1,
  critMode: 'avg',
  bonusStats: [],
  conditionals: [],
  enemyStats: [],
})

// for the current implementation the team is limited to only the first frame.
export function getTeamFrame0(team: Team): OptFrame {
  return team.frames[0] ?? emptyFrame0()
}

/** Saved rows are never changed in place, so this stays as it is. */
export function getTeamEnemy(team: Team): TeamEnemy {
  const { enemyDef, enemyStunMultiplier, enemyPreset } = team
  const { enemyStats } = getTeamFrame0(team)
  return { enemyDef, enemyStunMultiplier, enemyPreset, enemyStats }
}

export function initialTeam(mainKey: CharacterKey): Team {
  return {
    teammates: [{ characterKey: mainKey, optConfigId: undefined }],
    frames: [emptyFrame0()],
    enemyDef: 953,
    enemyStunMultiplier: 150,
  }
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
