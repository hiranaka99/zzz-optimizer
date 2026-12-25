import { specificDmgTypeKeys } from '@genshin-optimizer/zzz/db'
import { withDamageType1 } from '@genshin-optimizer/zzz/formula'
import type { ResolvedTargetHit } from '@genshin-optimizer/zzz/formula-ui'
import { DmgTypeDropdown } from '../DmgTypeDropdown'
import type { ChangeHit } from './useTargetHits'

export function SpecificDmgTypeSelector({
  hit: { ref, entry },
  change,
}: {
  hit: ResolvedTargetHit
  change: ChangeHit
}) {
  if (!entry?.overlays?.damageType1 || !ref) return null
  return (
    <DmgTypeDropdown
      dmgType={ref.damageType1}
      keys={specificDmgTypeKeys}
      setDmgType={(dmgType) => change((ref) => withDamageType1(ref, dmgType))}
    />
  )
}
