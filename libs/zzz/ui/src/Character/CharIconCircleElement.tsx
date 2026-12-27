import { characterCircles } from '@genshin-optimizer/zzz/assets/characters'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'

export function CharIconCircle({
  characterKey,
}: {
  characterKey: CharacterKey
}) {
  return (
    <img
      loading="lazy"
      decoding="async"
      src={characterCircles[characterKey]}
      alt=""
      style={{ display: 'flex', width: '1.5em', height: '1.5em' }}
    />
  )
}
