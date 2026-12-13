import {
  nameToKey,
  notEmpty,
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
  hakushinSkillMap,
} from '@genshin-optimizer/zzz/dm'
import type { CharacterDatum } from '../../../char'
import { extractParamsFromString } from './util'

export type CharactersData = Record<CharacterKey, CharacterDatum> & {
  Aria: CharacterDatum & {
    fandomPower: ReturnType<typeof extractAriaFandomPower>
    etherVeil: ReturnType<typeof extractAriaEtherVeil>
  }
  Sigrid: CharacterDatum & {
    skillBonuses: ReturnType<typeof extractSigridSkillBonuses>
  }
}
export function getCharactersData(
  characters = getCharactersDetailedJSONData()
): CharactersData {
  const data = objMap(
    characters,
    ({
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
    }) => {
      const skillParams = extractSkillParams(skills, id)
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
  }
}

// ZZZ 3.4, HakushinData c89ce79 character/1501.json, Basic Attack: Perfect Pitch.
function extractAriaFandomPower(skills: CharacterData['skills']) {
  const pitch = skills.Basic.Description.filter(
    (desc) =>
      desc.Name === 'Basic Attack: Perfect Pitch' &&
      desc.Desc &&
      filterUnbuffedKits(desc)
  )
  const text = pitch[0]?.Desc?.replace(/<[^>]+>/g, '') ?? ''
  const matches = [
    ...text.matchAll(
      /each absorbed Fandom Power instantly increasing charge level by 1 and granting 1 stack of a buff that increases the next Basic Attack: Perfect Pitch's Ether Anomaly Buildup by (\d+(?:\.\d+)?)%\. This buff can stack up to (\d+) times and is removed after the attack ends\./g
    ),
  ]
  if (pitch.length !== 1 || matches.length !== 1)
    throw new Error(
      'Aria: missing or ambiguous Fandom Power values in Perfect Pitch'
    )
  const anomBuildup_ = Number(matches[0][1]) / 100
  const maxStacks = Number(matches[0][2])
  if (anomBuildup_ !== 0.1 || maxStacks !== 2)
    throw new Error('Aria: Fandom Power values changed since ZZZ 3.4')
  return { anomBuildup_, maxStacks }
}

// HakushinData character/1501.json:1334–1335. The hit tables omit the Veil.
function extractAriaEtherVeil(skills: CharacterData['skills']) {
  const ultimates = skills.Chain.Description.filter(
    (desc) =>
      desc.Name === 'Ultimate: 100% Energy' &&
      desc.Desc &&
      filterUnbuffedKits(desc)
  )
  const text = ultimates[0]?.Desc?.replace(/<[^>]+>/g, '') ?? ''
  const matches = [
    ...text.matchAll(
      /While Ether Veil: Delusion Reprise is active, all squad members gain an additional (\d+) ATK for (\d+)s\. Re-activating Ether Veil: Delusion Reprise will first cancel any existing instance of Ether Veil: Delusion Reprise\./g
    ),
  ]
  if (ultimates.length !== 1 || matches.length !== 1)
    throw new Error('Aria: missing or ambiguous Ether Veil in Ultimate')
  const atk = Number(matches[0][1])
  const duration = Number(matches[0][2])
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

function extractSkillParams(skills: CharacterData['skills'], agentId: string) {
  const skillParams = Object.fromEntries(
    Object.entries(skills).map(([key, skill]) => {
      return [
        hakushinSkillMap[key],
        Object.fromEntries(
          skill.Description.filter(filterUnbuffedKits).map((desc) => {
            // Only record each skill once.
            // Many skills show up twice, e.g. once for dmg, once for daze
            // But we have all the dmg, daze, anom info in the params
            const ids = new Map<string, number>()
            const rows = (desc.Param ?? []).filter(filterUnbuffedKits)
            const hits = rows.flatMap((par) =>
              Object.entries(par.Param ?? {})
                .map(
                  ([
                    id,
                    {
                      DamagePercentage,
                      DamagePercentageGrowth,
                      StunRatio,
                      StunRatioGrowth,
                      AttributeInfliction,
                    },
                  ]) => {
                    if (!ids.has(id)) {
                      ids.set(id, ids.size)
                      return {
                        DamagePercentage,
                        DamagePercentageGrowth,
                        StunRatio,
                        StunRatioGrowth,
                        AttributeInfliction,
                      }
                    }
                    return undefined
                  }
                )
                .filter(notEmpty)
            )
            const name = nameToKey(desc.Name)
            if (
              agentId === '1501' &&
              name === 'BasicAttackPerfectPitch' &&
              desc.Param
            ) {
              // ZZZ 3.4 character/1501.json:496–691. Keep saved targets 0–4.
              // 1501022 is shared but gains ExChargeAttack only with 1501008
              // (Aria_CoAttackManager.json:329–401), so it needs a second target.
              function hit(id: string) {
                const index = ids.get(id)
                if (index === undefined)
                  throw new Error(`Aria: missing Perfect Pitch skill ${id}`)
                return hits[index]
              }
              function coordinated(main: string) {
                if (
                  !rows.some(({ Param }) => Param?.[main] && Param['1501022'])
                )
                  throw new Error(
                    `Aria: missing coordinated Perfect Pitch hit for ${main}`
                  )
                return [hit(main), hit('1501022')]
              }
              return [
                name,
                [
                  hit('1501005'),
                  hit('1501006'),
                  ...coordinated('1501007'),
                  ...coordinated('1501008'),
                ],
              ]
            }
            return [name, hits]
          })
        ),
      ]
    })
  )
  verifyObjKeys(skillParams, allSkillKeys)
  return skillParams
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
      extractParamsFromString(Desc.replaceAll('Soldier 0 - Anby', 'Anby'))
    )
  data.unshift(range(1, data[0].length).map(() => 0))
  data.unshift(range(1, data[0].length).map(() => 0))

  return transposeArray(data)
}
