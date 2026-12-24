import { DropdownButton } from '@genshin-optimizer/common/ui'
import {
  type AttributeKey,
  allAttributeKeys,
} from '@genshin-optimizer/zzz/consts'
import { withAttribute } from '@genshin-optimizer/zzz/formula'
import type { ResolvedTargetHit } from '@genshin-optimizer/zzz/formula-ui'
import { AttributeName } from '@genshin-optimizer/zzz/ui/character'
import { MenuItem } from '@mui/material'
import type { ChangeHit } from './useTargetHits'

export function AttributeOverlaySelector({
  hit: { ref, entry },
  change,
}: {
  hit: ResolvedTargetHit
  change: ChangeHit
}) {
  if (!entry?.overlays?.attribute || !ref) return null
  return (
    <DropdownButton
      title={
        ref.attribute ? (
          <AttributeName attribute={ref.attribute} />
        ) : (
          'No Attribute'
        )
      }
      color={ref.attribute}
    >
      <MenuItem onClick={() => change((ref) => withAttribute(ref, undefined))}>
        No Attribute
      </MenuItem>
      {allAttributeKeys.map((attr: AttributeKey) => (
        <MenuItem
          key={attr}
          onClick={() => change((ref) => withAttribute(ref, attr))}
        >
          <AttributeName attribute={attr} />
        </MenuItem>
      ))}
    </DropdownButton>
  )
}
