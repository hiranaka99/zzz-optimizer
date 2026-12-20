import { getUnitStr } from '@genshin-optimizer/common/util'
import { type StatKey, statKeyTextMap } from '@genshin-optimizer/zzz/consts'
import { getStatIcon } from '@genshin-optimizer/zzz/svgicons/stat'

export function StatDisplay({
  statKey,
  showPercent = false,
  disableIcon = false,
}: {
  statKey: StatKey
  showPercent?: boolean
  disableIcon?: boolean
}) {
  // const { t: tk } = useTranslation('statKey_gen')
  const text = (
    <span>
      {statKeyTextMap[statKey] ?? statKey}
      {/* TODO: translation {tk(statKey)} */}
      {showPercent && getUnitStr(statKey)}
    </span>
  )
  if (disableIcon) return text
  return (
    <span>
      {getStatIcon(statKey)?.inline} {text}
    </span>
  )
}
