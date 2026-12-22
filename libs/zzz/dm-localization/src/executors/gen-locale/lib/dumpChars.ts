import { dumpFile } from '@genshin-optimizer/common/pipeline'
import { nameToKey } from '@genshin-optimizer/common/util'
import {
  type CharacterKey,
  graceHeaderOnlyAbilities,
  juFufuHeaderOnlyAbilities,
  sigridHeaderOnlyAbilities,
} from '@genshin-optimizer/zzz/consts'
import type { CharacterData } from '@genshin-optimizer/zzz/dm'
import {
  filterUnbuffedKits,
  getCharactersDetailedJSONData,
  getHitRows,
} from '@genshin-optimizer/zzz/dm'
import { processText } from './util'

export function dumpChars(fileDir: string) {
  const charNames = {} as Record<CharacterKey, string>

  Object.entries(getCharactersDetailedJSONData()).forEach(
    ([charKey, charData]) => {
      charNames[charKey] = charData.name
      const skills = getSkillStrings(charKey as CharacterKey, charData.skills)
      // Row 1561021 has one unnamed total. Label its damage breakdown for
      // both the calculator and saved Optimize targets in formula index order.
      // https://github.com/hiranaka99/zzz-optimizer/issues/278#issuecomment-7871199967
      if (charKey === 'Velina')
        skills['special']['CondensedCyclone'].params = [
          'Total (6 ticks and finisher)',
          'Single tick',
          'Finisher',
        ]
      // The game shows this row as skill 1181018 / 29 without a name
      // (HakushinData c89ce79, character/1181.json). "Per throw" is our own
      // label, read from the divisor.
      if (charKey === 'Grace')
        skills['special']['SpecialAttackObstructionRemovalCycle'].params = [
          'Per throw',
        ]

      dumpFile(`${fileDir}/char_${charKey}_gen.json`, {
        name: charData.name,
        fullName: charData.fullname,
        ...skills,
        core: getCoreStrings(charData.cores),
        ability: getAbilityStrings(charData.cores),
        mindscapes: getMindscapeStrings(charData.mindscapes),
        potential: getPotentialStrings(charData.potential),
      })
    }
  )
  dumpFile(`${fileDir}/charNames_gen.json`, charNames)
}

function getSkillStrings(charKey: CharacterKey, data: CharacterData['skills']) {
  const skillExceptions = new Set([
    'StanceJougen',
    'StanceKagen',
    ...graceHeaderOnlyAbilities,
    ...juFufuHeaderOnlyAbilities,
    'BasicAttackFallingPetalsDownfallFirstForm',
    'BasicAttackFallingPetalsDownfallSecondForm',
    'ChasingThunder',
    'SweepingCyclone',
    'CondensedCyclone',
    ...sigridHeaderOnlyAbilities,
  ])
  return Object.fromEntries(
    Object.entries(data).map(([key, skill]) => [
      `${key.charAt(0).toLowerCase()}${key.slice(1)}`,
      Object.fromEntries(
        skill.Description.filter(
          (ability) =>
            !!ability.Desc || skillExceptions.has(nameToKey(ability.Name))
        )
          .filter(filterUnbuffedKits)
          .map((ability) => {
            return [
              nameToKey(ability.Name),
              {
                name: ability.Name,
                desc: processText(ability.Desc || ''),
                // Hit labels, looked up by hit index. The row texts are on a
                // separate entry with the same name. Join them by key, since
                // Corin's Defensive Assist garbles the dash on the row entry.
                params: skill.Description.filter(
                  (ability2) =>
                    !!ability2.Param &&
                    nameToKey(ability2.Name) === nameToKey(ability.Name)
                )
                  .filter(filterUnbuffedKits)
                  .flatMap((ability2) => getHitRows(charKey, ability2))
                  .map(({ label }) => `${label} `),
              },
            ]
          })
      ),
    ])
  )
}

function getCoreStrings(data: CharacterData['cores']) {
  return {
    name: Object.values(data.Level).filter(filterUnbuffedKits)[1].Name[0],
    desc: Object.values(data.Level)
      .filter(filterUnbuffedKits)
      .map((level) => processText(level.Desc[0])),
  }
}

function getAbilityStrings(data: CharacterData['cores']) {
  return {
    name: Object.values(data.Level).filter(filterUnbuffedKits)[1].Name[1],
    desc: processText(
      Object.values(data.Level).filter(filterUnbuffedKits)[1].Desc[1]
    ),
  }
}

function getMindscapeStrings(data: CharacterData['mindscapes']) {
  return Object.fromEntries(
    Object.values(data).map((ms) => [
      ms.Level,
      {
        name: ms.Name,
        desc: processText(ms.Desc),
        flavor: processText(ms.Desc2),
      },
    ])
  )
}

function getPotentialStrings(data: CharacterData['potential']) {
  if (Object.keys(data).length === 0) {
    return {}
  }
  const desc = Object.values(data).map((pot) => processText(pot.Desc))
  desc.unshift('')
  return {
    name: Object.values(data).filter((_, i) => i > 0)[0].Name,
    desc,
  }
}
