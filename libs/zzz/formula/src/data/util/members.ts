import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'

export const members = [...allCharacterKeys] as const
export type Member = (typeof members)[number]

export function isMember(x: string): x is Member {
  return members.includes(x as Member)
}
