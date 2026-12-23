import {
  nameToKey,
  objMap,
  range,
  transposeArray,
  verifyObjKeys,
} from '@genshin-optimizer/common/util'
import { allSkillKeys, type CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { CharacterData } from '@genshin-optimizer/zzz/dm'
import {
  filterUnbuffedKits,
  getCharactersDetailedJSONData,
  getHitRows,
  type HitRow,
  type HitTerm,
  hakushinSkillMap,
  type SkillAbility,
} from '@genshin-optimizer/zzz/dm'
import type { CharacterDatum, SkillHit, SkillParam } from '../../../char'
import { extractParamsFromString } from './util'

export type CharactersData = Record<CharacterKey, CharacterDatum> & {
  Aria: CharacterDatum & {
    fandomPower: ReturnType<typeof extractAriaFandomPower>
    etherVeil: ReturnType<typeof extractAriaEtherVeil>
  }
  Sigrid: CharacterDatum & {
    skillBonuses: ReturnType<typeof extractSigridSkillBonuses>
  }
  Sunna: CharacterDatum & {
    angelicChordinationDuration: number
    etherVeil: ReturnType<typeof extractSunnaEtherVeil>
  }
}
export function getCharactersData(
  characters = getCharactersDetailedJSONData()
): CharactersData {
  const data = objMap(
    characters,
    (
      {
        id,
        rarity,
        attribute,
        specialty,
        faction,
        stats,
        promotionStats,
        coreStats,
        skills,
        cores,
        mindscapes,
        potential,
      },
      charKey
    ) => {
      const skillParams = extractSkillParams(charKey, skills)
      const coreParams = extractCoreParams(cores)
      const abilityParams = extractAbilityParams(cores)
      const mindscapeParams = extraMindscapeParams(mindscapes)
      const potentialParams = extractPotentialParams(potential)

      return {
        id,
        rarity,
        attribute,
        specialty,
        faction,
        stats,
        promotionStats,
        coreStats,
        skillParams,
        coreParams,
        abilityParams,
        mindscapeParams,
        potentialParams,
      }
    }
  )

  data.Aria.skillParams.basic['BasicAttackPerfectPitch'] =
    extractAriaPerfectPitch(characters.Aria.skills)
  delete data.Nicole.skillParams.dodge['DashAttackDoAsIPlease']
  return {
    ...data,
    Aria: {
      ...data.Aria,
      fandomPower: extractAriaFandomPower(characters.Aria.skills),
      etherVeil: extractAriaEtherVeil(characters.Aria.skills),
    },
    Sigrid: {
      ...data.Sigrid,
      skillBonuses: extractSigridSkillBonuses(characters.Sigrid.skills),
    },
    Sunna: {
      ...data.Sunna,
      angelicChordinationDuration: extractAngelicChordinationDuration(
        characters.Sunna.skills
      ),
      etherVeil: extractSunnaEtherVeil(characters.Sunna.skills),
    },
  }
}

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:700–701.
function extractAngelicChordinationDuration(skills: CharacterData['skills']) {
  const [duration] = skillValues(
    'Sunna',
    skills.Special,
    'EX Special Attack: Bubblegum Barrage',
    'Angelic Chord-ination duration',
    /all Agents in the squad gain Angelic Chord-ination for (\d+)s\./g
  )
  return duration
}

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:705–706.
function extractSunnaEtherVeil(skills: CharacterData['skills']) {
  const [atk, duration] = skillValues(
    'Sunna',
    skills.Special,
    'EX Special Attack: Special Photography Technique',
    'Ether Veil',
    /While Ether Veil: Delusion Reprise is active, all squad members gain an additional (\d+) ATK for (\d+)s\. Re-activating Ether Veil: Delusion Reprise will cancel the existing instance of Ether Veil: Delusion Reprise\./g
  )
  if (atk !== 50 || duration !== 40)
    throw new Error('Sunna: Ether Veil values changed since ZZZ 3.4')
  return { atk, duration }
}

function skillValues(
  key: CharacterKey,
  skill: CharacterData['skills']['Basic' | 'Chain' | 'Special'],
  name: string,
  effect: string,
  pattern: RegExp
) {
  const sources = skill.Description.filter(
    (desc) => desc.Name === name && desc.Desc && filterUnbuffedKits(desc)
  )
  const text = sources[0]?.Desc?.replace(/<[^>]+>/g, '') ?? ''
  const matches = [...text.matchAll(pattern)]
  if (sources.length !== 1 || matches.length !== 1)
    throw new Error(`${key}: missing or ambiguous ${effect} in ${name}`)
  return matches[0].slice(1).map(Number)
}

// ZZZ 3.4, HakushinData c89ce79 character/1501.json, Basic Attack: Perfect Pitch.
function extractAriaFandomPower(skills: CharacterData['skills']) {
  const [percent, maxStacks] = skillValues(
    'Aria',
    skills.Basic,
    'Basic Attack: Perfect Pitch',
    'Fandom Power',
    /each absorbed Fandom Power instantly increasing charge level by 1 and granting 1 stack of a buff that increases the next Basic Attack: Perfect Pitch's Ether Anomaly Buildup by (\d+(?:\.\d+)?)%\. This buff can stack up to (\d+) times and is removed after the attack ends\./g
  )
  const anomBuildup_ = percent / 100
  if (anomBuildup_ !== 0.1 || maxStacks !== 2)
    throw new Error('Aria: Fandom Power values changed since ZZZ 3.4')
  return { anomBuildup_, maxStacks }
}

// HakushinData character/1501.json:1334–1335. The hit tables omit the Veil.
function extractAriaEtherVeil(skills: CharacterData['skills']) {
  const [atk, duration] = skillValues(
    'Aria',
    skills.Chain,
    'Ultimate: 100% Energy',
    'Ether Veil',
    /While Ether Veil: Delusion Reprise is active, all squad members gain an additional (\d+) ATK for (\d+)s\. Re-activating Ether Veil: Delusion Reprise will first cancel any existing instance of Ether Veil: Delusion Reprise\./g
  )
  // ZZZ 3.4 ZenlessData e3945772, FileCfg/AbilityConfigTemplateTb.json
  // 15011301: AS_BaseAttackDelta and AS_ThemeSpace_Duration.
  if (atk !== 50 || duration !== 30)
    throw new Error('Aria: Ether Veil disagrees with the 3.4 overrides')
  return { atk, duration }
}

// HakushinData c89ce79, character/1591.json. The hit tables omit these
// bonuses. Check the English clauses against the 3.4 Sigrid_UniqueSkill
// overrides (ZenlessData e394577, FileCfg/AbilityConfigTemplateTb.json, #157).
function extractSigridSkillBonuses(skills: CharacterData['skills']) {
  function bonus(
    skill: 'Basic' | 'Chain',
    name: string,
    pattern: RegExp,
    override: number
  ) {
    const descriptions = skills[skill].Description.filter(
      (desc) => desc.Name === name && desc.Desc && filterUnbuffedKits(desc)
    )
    const text = descriptions[0]?.Desc?.replace(/<[^>]+>/g, '') ?? ''
    const matches = [...text.matchAll(pattern)]
    if (descriptions.length !== 1 || matches.length !== 1)
      throw new Error(`Sigrid: missing or ambiguous bonus in ${name}`)
    const value = Number(matches[0][1]) / 100
    if (value !== override)
      throw new Error(
        `Sigrid: ${name} bonus ${value} disagrees with the 3.4 override ${override}`
      )
    return value
  }

  return {
    tempered: bonus(
      'Chain',
      'Chain Attack: Encroaching Ice',
      /Tempered effect, increasing the DMG dealt by subsequent Basic Attack: Converging Spear attacks by (\d+(?:\.\d+)?)%/g,
      0.2 // AS_QTEDamageBoostPerStack
    ),
    successfulBlock: bonus(
      'Basic',
      'Basic Attack: Converging Spear',
      /On a successful block, the attack's DMG is negated, the next Basic Attack: Converging Spear deals (\d+(?:\.\d+)?)% more Daze/g,
      1 // AS_BranchExtraStunRatio
    ),
  }
}

// Main and Growth depend on the display row. Only these five fields
// describe the hit itself across both DMG and Daze rows.
function skillParam({
  DamagePercentage,
  DamagePercentageGrowth,
  StunRatio,
  StunRatioGrowth,
  AttributeInfliction,
}: SkillHit): SkillHit {
  return {
    DamagePercentage,
    DamagePercentageGrowth,
    StunRatio,
    StunRatioGrowth,
    AttributeInfliction,
  }
}

// ZZZ 3.4 character/1501.json:496–886. Keep saved targets 0–4.
// 1501022 gains ExChargeAttack only with 1501008
// (Aria_CoAttackManager.json:329–401), so it needs a second target.
function extractAriaPerfectPitch(skills: CharacterData['skills']) {
  const tables = skills.Basic.Description.filter(
    (desc) =>
      desc.Name === 'Basic Attack: Perfect Pitch' &&
      desc.Param &&
      filterUnbuffedKits(desc)
  )
  if (tables.length !== 1)
    throw new Error('Aria: missing or ambiguous Perfect Pitch hit table')
  const rows = tables[0].Param!.filter(filterUnbuffedKits)
  const hits = new Map<string, SkillHit>()
  for (const { Param } of rows) {
    for (const [id, source] of Object.entries(Param ?? {})) {
      const first = hits.get(id) ?? skillParam(source)
      for (const field of Object.keys(first) as (keyof SkillHit)[]) {
        if (!Number.isFinite(first[field]) || first[field] !== source[field])
          throw new Error(`Aria: inconsistent Perfect Pitch ${id} ${field}`)
      }
      hits.set(id, first)
    }
  }
  function hit(id: string) {
    const value = hits.get(id)
    if (!value) throw new Error(`Aria: missing Perfect Pitch skill ${id}`)
    return value
  }
  function coordinated(main: string, attack: string) {
    for (const stat of ['DMG', 'Daze']) {
      const label = `${attack} ${stat} Multiplier (Coordinated)`
      const matches = rows.filter(({ Name }) => Name === label)
      const params = matches[0]?.Param
      if (matches.length !== 1 || !params?.[main] || !params['1501022'])
        throw new Error(`Aria: missing or ambiguous Perfect Pitch ${label}`)
    }
    return [hit(main), hit('1501022')]
  }
  return [
    hit('1501005'),
    hit('1501006'),
    ...coordinated('1501007', 'Charge Level Three Attack'),
    ...coordinated('1501008', 'Enhanced Charge Attack'),
  ]
}

function extractSkillParams(
  charKey: CharacterKey,
  skills: CharacterData['skills']
) {
  const skillParams = Object.fromEntries(
    Object.entries(skills).map(([key, skill]) => [
      hakushinSkillMap[key],
      Object.fromEntries(
        dropBlankAbilities(charKey, key, skill.Description)
          .filter(filterUnbuffedKits)
          .map((desc) => [
            nameToKey(desc.Name),
            getHitRows(charKey, desc).map((row) => hitParam(charKey, row)),
          ])
      ),
    ])
  )
  verifyObjKeys(skillParams, allSkillKeys)
  return skillParams
}

// The game ends Pyrois's Special Attack table with a blank row, which becomes an
// ability without a name or parameters. An unnamed ability that has parameters
// needs a look, so it is an error.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1551.json#L950
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AvatarSkillDesTemplateTb.json#L50937-L50949
function dropBlankAbilities(
  charKey: CharacterKey,
  skillKey: string,
  abilities: SkillAbility[]
) {
  const unnamed = abilities.filter(({ Name }) => !nameToKey(Name))
  if (unnamed.some(({ Param }) => Param?.length))
    throw new Error(`${charKey}: ${skillKey}: unnamed ability with parameters`)
  return abilities.filter((ability) => !unnamed.includes(ability))
}

// Agents whose hits keep their Potential Lv. 0 values
const potential0Agents: readonly CharacterKey[] = ['Jane', 'Soldier0Anby']

function hitParam(
  charKey: CharacterKey,
  { terms, potential0Terms }: HitRow
): SkillParam {
  const param = sumTerms(terms)
  if (!potential0Terms || !potential0Agents.includes(charKey)) return param
  return { ...param, potential0: skillParam(sumTerms(potential0Terms)) }
}

// The game shows the expression for DMG and Daze only. Anomaly Buildup is
// assumed to follow it.
function sumTerms(terms: HitTerm[]): SkillParam {
  const parts = terms.map(({ factor, data }) =>
    objMap(skillParam(data), (value) => roundFloat(value * factor))
  )
  if (parts.length === 1) return parts[0]
  return {
    ...objMap(parts[0], (_, field) =>
      roundFloat(parts.reduce((total, part) => total + part[field], 0))
    ),
    parts,
  }
}

// Drops binary rounding noise, e.g. 0.6679999999999999 becomes 0.668.
function roundFloat(value: number) {
  return Number(value.toPrecision(12))
}

function extractCoreParams(cores: CharacterData['cores']) {
  return transposeArray(
    Object.values(cores.Level)
      .filter(filterUnbuffedKits)
      .map(({ Desc }) =>
        // Janky override for Qingyi inconsistent text
        extractParamsFromString(
          Desc[0]
            .replace(
              'the Finishing Move will apply 1 extra stack of',
              'the Finishing Move will apply an extra stack of'
            )
            .replaceAll('Soldier 0 - Anby', 'Anby')
        )
      )
  )
}

function extractAbilityParams(cores: CharacterData['cores']) {
  return extractParamsFromString(
    Object.values(cores.Level)
      .filter(filterUnbuffedKits)[1]
      .Desc[1].replaceAll('Soldier 0 - Anby', 'Anby')
  )
}

function extraMindscapeParams(mindscapes: CharacterData['mindscapes']) {
  return Object.values(mindscapes).map(({ Desc }) =>
    extractParamsFromString(Desc.replaceAll('Soldier 0 - Anby', 'Anby'))
  )
}

function extractPotentialParams(potential: CharacterData['potential']) {
  if (Object.keys(potential).length === 0) return []
  const data = Object.values(potential)
    .filter((_, i) => i > 0)
    .map(({ Desc }) =>
      extractParamsFromString(
        Desc.replaceAll('Soldier 0 - Anby', 'Anby')
          // Jane's Lv. 5 text has its percent sign outside the color tag
          .replaceAll('</color>%', '%</color>')
      )
    )
  data.unshift(range(1, data[0].length).map(() => 0))
  data.unshift(range(1, data[0].length).map(() => 0))

  return transposeArray(data)
}
