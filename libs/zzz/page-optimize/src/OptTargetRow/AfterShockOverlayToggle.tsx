import { withOverlay } from '@genshin-optimizer/zzz/formula'
import type { ResolvedTargetHit } from '@genshin-optimizer/zzz/formula-ui'
import { AfterShockToggleButton } from '../AfterShockToggleButton'
import type { ChangeHit } from './useTargetHits'

export function AfterShockOverlayToggle({
  hit: { ref, entry },
  change,
}: {
  hit: ResolvedTargetHit
  change: ChangeHit
}) {
  if (!entry?.overlays?.damageType2 || !ref) return null
  return (
    <AfterShockToggleButton
      isAftershock={ref.damageType2 === 'aftershock'}
      setAftershock={(on) =>
        change((ref) =>
          withOverlay(ref, 'damageType2', on ? 'aftershock' : undefined)
        )
      }
    />
  )
}
