import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type Calculator,
  isMember,
  member0,
  member1,
  member2,
} from '@genshin-optimizer/zzz/formula'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import type { TFunction } from 'i18next'

/** Empty slots can repeat the first member. Keep squad order. */
export function squadMembers(calc: Calculator) {
  const keys = [member0, member1, member2].map((member) =>
    String(calc.compute(member.char.key).val)
  )
  return [...new Set(keys)].filter(isMember)
}

export function agentLabels(t: TFunction) {
  const agentName = (key: CharacterKey) =>
    t(`charNames_gen:${key}`, { defaultValue: key })
  function missingAgent(id: number) {
    const key = allCharacterKeys.find(
      (agent) => Number(getCharacterMeta(agent).id) === id
    )
    return { id, key, label: key ? agentName(key) : String(id) }
  }
  function agentOptions(
    options: readonly { key: CharacterKey; id: number }[],
    missing?: { id: number; label: string }
  ) {
    return (
      <>
        {missing && (
          <option value={missing.id} disabled>
            {missing.label}
          </option>
        )}
        {options.map(({ key, id }) => (
          <option key={key} value={id}>
            {agentName(key)}
          </option>
        ))}
      </>
    )
  }
  return { agentName, missingAgent, agentOptions }
}
