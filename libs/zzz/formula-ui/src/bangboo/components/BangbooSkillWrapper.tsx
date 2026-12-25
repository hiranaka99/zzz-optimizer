import type { BangbooSkillKey } from '@genshin-optimizer/zzz/consts'
import { own } from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { useZzzCalcContext } from '../../hooks'

/** For text that differs by the level of a skill of the squad's Bangboo */
export function BangbooSkillWrapper({
  skillKey,
  children,
}: {
  skillKey: BangbooSkillKey
  children: (level: number) => ReactNode
}) {
  const calc = useZzzCalcContext()
  return children(calc?.compute(own.bangboo[skillKey]).val || 1)
}
