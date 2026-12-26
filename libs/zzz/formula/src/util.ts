import type { Preset, Read } from '@genshin-optimizer/game-opt/engine'
import { nonStackingTeamDataEntries } from '@genshin-optimizer/game-opt/engine'
import {
  allDiscSetKeys,
  type BangbooKey,
  type BangbooLevelKey,
  type CharacterKey,
  type DiscMainStatKey,
  type DiscSetKey,
  type DiscSubStatKey,
  getDiscMainStatVal,
  getDiscSubStatBaseVal,
  type MilestoneKey,
  type PhaseKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { bangbooReach } from './bangbooReach'
import type { Calculator } from './calculator'
import { abloomSourceTeamData } from './data/char/abloomSource'
import { ariaAbloomTeamData } from './data/char/ariaAbloom'
import { ordinaryLuminizeTeamData } from './data/char/ordinaryLuminize'
import { seedVanguardTeamData } from './data/char/seedVanguard'
import { catsGazeTeamData } from './data/char/sunnaCatsGaze'
import { anomalyBuilderTeamData } from './data/common/anomalyBuilder'
import { vortexTeamData } from './data/common/vortexAttribution'
import type { Member, Tag, TagMapNodeEntries } from './data/util'
import {
  convert,
  enemyTag,
  getStatFromStatKey,
  own,
  ownBuff,
  ownTag,
  reader,
  teamBuff,
} from './data/util'

export function withPreset(
  preset: Preset,
  ...data: TagMapNodeEntries
): TagMapNodeEntries {
  return data.map(({ tag, value }) => ({ tag: { ...tag, preset }, value }))
}
export function withMember(
  src: Member,
  ...data: TagMapNodeEntries
): TagMapNodeEntries {
  return data.map(({ tag, value }) => ({ tag: { ...tag, src }, value }))
}

type TempICharacter = {
  key: CharacterKey
  level: number
  promotion: number
  basic: number
  dodge: number
  special: number
  chain: number
  assist: number
  core: number
  mindscape: number
  potential: number
}
export function charTagMapNodeEntries(data: TempICharacter): TagMapNodeEntries {
  const {
    key,
    lvl,
    promotion,
    basic,
    dodge,
    special,
    chain,
    assist,
    core,
    mindscape,
    potential,
  } = own.char
  const { char, iso, [data.key]: sheet } = reader.withAll('sheet', [])

  return [
    char.reread(sheet),
    iso.reread(sheet),

    key.add(data.key),
    lvl.add(data.level),
    basic.add(data.basic),
    dodge.add(data.dodge),
    special.add(data.special),
    chain.add(data.chain),
    assist.add(data.assist),
    core.add(data.core),
    promotion.add(data.promotion),
    mindscape.add(data.mindscape),
    potential.add(data.potential),

    // Default char
    ownBuff.base.crit_.add(0.05),
    ownBuff.base.crit_dmg_.add(0.5),
    ownBuff.base.laceration_dmg_.add(1.5),
  ]
}

type WengineConfig = {
  key: WengineKey
  level: number
  modification: MilestoneKey
  phase: PhaseKey
}

export type CandidateWengines = {
  keys: readonly WengineKey[]
  fixed: WengineConfig | undefined
}

/** Previews use the whole catalog. Solver requests bind just the eligible
 * sheets, in catalog order, and can supply the stats of a fixed candidate. */
export function candidateEquipmentEntries(
  scope?: CandidateWengines
): TagMapNodeEntries {
  const engines = !scope
    ? [reader.sheet('agg').reread(reader.sheet('wengine'))]
    : scope.fixed
      ? wengineTagMapNodeEntries(scope.fixed)
      : scope.keys.map((key) => reader.sheet('agg').reread(reader.sheet(key)))
  return [...engines, reader.sheet('agg').reread(reader.sheet('disc'))]
}

export function wengineTagMapNodeEntries(
  wengInfo: WengineConfig | undefined
): TagMapNodeEntries {
  if (!wengInfo) return []
  return [
    reader.sheet('agg').reread(reader.sheet(wengInfo.key)),
    own.common.count.sheet(wengInfo.key).add(1),
    own.wengine.lvl.add(wengInfo.level),
    own.wengine.modification.add(wengInfo.modification),
    own.wengine.phase.add(wengInfo.phase),
  ]
}

type BangbooConfig = { key: BangbooKey } & Record<BangbooLevelKey, number>

/**
 * A squad has one Bangboo. Every member reads its sheet as their own, so what
 * it does for one Agent depends on that Agent's conditionals and stats.
 * @param members The whole squad, for the condition of the Bangboo
 */
export function bangbooTagMapNodeEntries(
  bangboo: BangbooConfig | undefined,
  members: readonly CharacterKey[]
): TagMapNodeEntries {
  if (!bangboo) return []
  const { lvl, activeSkill, additionalAbility, reached } = own.bangboo
  return [
    reader.sheet('agg').reread(reader.sheet(bangboo.key)),
    lvl.add(bangboo.level),
    activeSkill.add(bangboo.activeSkill),
    additionalAbility.add(bangboo.additionalAbility),
    ...bangbooReach(bangboo, members).agents.flatMap((member) =>
      withMember(member, reached.add(1))
    ),
  ]
}

export function discTagMapNodeEntries(
  stats: Partial<Record<DiscMainStatKey | DiscSubStatKey, number>>,
  sets: Partial<Record<DiscSetKey, number>>
): TagMapNodeEntries {
  const {
    common: { count },
    initial,
  } = convert(ownTag, { sheet: 'disc', et: 'own' })
  return [
    // Keep catalog order independent of the order in which discs were equipped.
    ...allDiscSetKeys
      .filter((key) => (sets[key] ?? 0) >= 2)
      .map((key) => reader.sheet('agg').reread(reader.sheet(key))),

    // Add `sheet:dyn` between the stat and the buff so that we can `detach` them easily
    // Used for disc main/sub stats, as those are fed into the builder at run-time, after nodes are optimized
    reader.withTag({ sheet: 'agg', qt: 'initial' }).reread(reader.sheet('dyn')),
    ...Object.entries(stats).map(([k, v]) =>
      getStatFromStatKey(initial, k).sheet('dyn').add(v)
    ),

    ...Object.entries(sets).map(([k, v]) =>
      count.sheet(k as DiscSetKey).add(v)
    ),
  ]
}

/**
 * @param extraRolls Substat rolls on top of those of the discs. Each is worth as
 * much as on an S-Rank disc, whatever rank the discs have.
 */
export function discsToTagMapNodeEntries(
  discs: IDisc[],
  extraRolls: readonly DiscSubStatKey[] = []
): TagMapNodeEntries {
  const sets: Partial<Record<DiscSetKey, number>> = {},
    stats: Partial<Record<DiscMainStatKey | DiscSubStatKey, number>> = {}
  discs.forEach(({ setKey, mainStatKey, substats, level, rarity }) => {
    sets[setKey] = (sets[setKey] ?? 0) + 1
    stats[mainStatKey] =
      (stats[mainStatKey] ?? 0) + getDiscMainStatVal(rarity, mainStatKey, level)
    substats.forEach(({ key, upgrades }) => {
      if (!key || !upgrades) return
      stats[key] =
        (stats[key] ?? 0) + getDiscSubStatBaseVal(key, rarity) * upgrades
    })
  })
  for (const key of extraRolls)
    stats[key] = (stats[key] ?? 0) + getDiscSubStatBaseVal(key, 'S')
  return discTagMapNodeEntries(stats, sets)
}

const teamCount = ownBuff.common.count.with('et', 'team')

/**
 * What formulas can ask about a squad member outside the roster. They have no key
 * or specialty on their own tags, so effects of Agents in the squad and those that
 * read their stats don't find them: Roxy's longer Windswept or Dialyn's share of
 * their ATK, for example. Their attribute needs no stats, and Remielle's hits take
 * it from the next squad member. Their specialty, faction and attribute still add
 * to `team.common.count`, so Additional Abilities and other squad counts include
 * them without setting `own.common.count`, which per-member Anomaly lookups use to
 * check for stats.
 */
const memberWithoutStats = (member: Member): TagMapNodeEntries => {
  const { attribute, specialty, faction } = getCharacterMeta(member)
  return [
    ...withMember(
      member,
      own.char.key.add(''),
      ownBuff.char.specialty.add(''),
      ownBuff.char.attribute.add(attribute)
    ),
    teamCount.withSpecialty(specialty).add(1),
    teamCount.withFaction(faction).add(1),
    teamCount[attribute].add(1),
  ]
}

/**
 * @param members The whole squad, in order
 * @param roster The members in the roster, for whom the calculator also gets
 * their stats. The others keep their place in the squad, but no hit scales with
 * them, so they can't have built the Anomaly that it needs.
 */
export function teamData(
  members: readonly Member[],
  roster: readonly Member[] = members
): TagMapNodeEntries {
  const teamEntry = reader.with('et', 'team')
  const { own, enemy, teamBuff, notOwnBuff } = reader
    .sheet('agg')
    .withAll('et', [])
  return [
    ...members
      .filter((member) => !roster.includes(member))
      .flatMap(memberWithoutStats),
    ...vortexTeamData(members, roster),
    ...anomalyBuilderTeamData(members, roster),
    ...abloomSourceTeamData(members),
    ...ariaAbloomTeamData(members, roster),
    ...ordinaryLuminizeTeamData(members, roster),
    ...seedVanguardTeamData(members),
    ...(roster.includes('Sunna') ? catsGazeTeamData : []),
    // memberx. They are the same for every reader, so the reads don't need the
    // `dst` of a squad member, which gear can't know for its wearer.
    (['member0', 'member1', 'member2'] as const).map((et, i) =>
      reader.withTag({ et }).reread(
        reader.withTag({
          et: 'own',
          dst: null,
          src: members[i] ?? members[0],
        })
      )
    ),
    // prev/nextMember
    members.flatMap((dst, i) => {
      const arr = [
        reader
          .withTag({ et: 'prevMember', dst })
          .reread(
            reader.withTag({ et: 'own', dst: null, src: members.at(i - 1)! })
          ),
        reader.withTag({ et: 'nextMember', dst }).reread(
          reader.withTag({
            et: 'own',
            dst: null,
            src: members.at((i + 1) % members.length)!,
          })
        ),
      ]
      return arr
    }),
    // Target Entries
    members.map((dst) =>
      reader
        .withTag({ et: 'target', dst })
        .reread(reader.withTag({ et: 'own', dst: null, src: dst }))
    ),
    // Team Buff
    members.flatMap((dst) => {
      const entry = own.with('src', dst)
      return members.map((src) =>
        entry.reread(teamBuff.withTag({ dst, src, name: null }))
      )
    }),
    // Not Self Buff
    members.flatMap((dst) => {
      const entry = own.with('src', dst)
      return members
        .filter((src) => src !== dst)
        .map((src) =>
          entry.reread(notOwnBuff.withTag({ dst, src, name: null }))
        )
    }),
    // Enemy Debuff
    members.map((src) =>
      enemy.reread(
        reader.withTag({ et: 'enemyDeBuff', dst: null, src, name: null })
      )
    ),
    ...(nonStackingTeamDataEntries(members) as TagMapNodeEntries),

    // Total Team Stat
    members.map((src) => teamEntry.add(reader.withTag({ src, et: 'own' }))),
  ].flat()
}

// Enemy stats on `ownBuff.listing` that still debuff the main unit's targets.
const ENEMY_DEBUFF_QS: ReadonlySet<string> = new Set(
  Object.keys(enemyTag.common)
)

/** Match listing reads and sheet fields by sheet + register name. */
export function teamBuffListingKey(tag: Tag): string | null {
  const { sheet, name } = tag
  return sheet && name ? `${sheet}:${name}` : null
}

export function isMindscapeGatedBuff(
  buffName: string | null | undefined,
  mindscape: number
): boolean {
  const match = buffName?.match(/^m(\d)_/)
  return !!match && Number.parseInt(match[1], 10) > mindscape
}

function isEnemyDebuffListingRead(read: Read<Tag>): boolean {
  const q = read.tag.q
  return read.tag.qt === 'common' && !!q && ENEMY_DEBUFF_QS.has(q)
}

function uniqReadsByListingKey(reads: Read<Tag>[]): Read<Tag>[] {
  const seen = new Set<string>()
  return reads.filter((read) => {
    const key = teamBuffListingKey(read.tag)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * Team-buff (and whitelisted enemy-debuff) listing reads for one teammate `src`.
 * Used by teammate buff UI discovery on the optimize page.
 */
export function listTeammateTeamBuffReads(
  calc: Calculator | null | undefined,
  teammateKey: CharacterKey,
  mindscape: number
): Read<Tag>[] {
  if (!calc) return []

  const reads = [
    ...calc.listFormulas(teamBuff.listing.buffs),
    ...calc
      .listFormulas(ownBuff.listing.buffs)
      .filter(isEnemyDebuffListingRead),
  ]

  return uniqReadsByListingKey(
    reads.filter(
      (read) =>
        read.tag.src === teammateKey &&
        // Global anomaly team buffs (e.g. Frostbite) use AnomalySection on this page.
        read.tag.sheet !== 'anomaly' &&
        !isMindscapeGatedBuff(read.tag.name, mindscape)
    )
  )
}

/**
 * Conditional keys (`sheet:name`) that gate the given listing reads.
 * @param owner Only the conditionals that this squad member owns
 */
export function conditionalKeysFromReads(
  calc: Calculator,
  reads: Read<Tag>[],
  // Whose settings they read. `preset0` has the shared ones of a squad's target.
  preset: Preset = 'preset0',
  owner?: CharacterKey
): Set<string> {
  return new Set(
    reads.flatMap((read) => {
      const conds = calc.compute(read.with('preset', preset)).meta.conds as
        | Record<
            string,
            Record<string, Record<string, Record<string, unknown>>>
          >
        | undefined
      return Object.values(conds ?? {}).flatMap((dst) =>
        Object.entries(dst ?? {}).flatMap(([src, sheets]) =>
          owner && src !== owner
            ? []
            : Object.entries(sheets ?? {}).flatMap(([sheet, names]) =>
                Object.keys(names ?? {}).map((name) => `${sheet}:${name}`)
              )
        )
      )
    })
  )
}

/**
 * Conditional keys of a teammate that change the main unit's own buffs, as those
 * of the squad member whose ATK Dialyn reads. They need not give the main unit a
 * buff themselves.
 */
export function teammateConditionalKeysReadByMain(
  calc: Calculator,
  teammateKey: CharacterKey,
  mainKey: CharacterKey,
  preset?: Preset
): Set<string> {
  const reads = calc
    .withTag({ src: mainKey, dst: mainKey })
    .listFormulas(ownBuff.listing.buffs)
    .filter(({ tag }) => tag.src === mainKey)
  return conditionalKeysFromReads(calc, reads, preset, teammateKey)
}
