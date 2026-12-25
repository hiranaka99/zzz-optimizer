import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { type BuildEquipPlan, takenPieces } from '@genshin-optimizer/zzz/db'
import { Typography } from '@mui/material'
import { Trans, useTranslation } from 'react-i18next'

/** How many pieces a build takes, and from which Agents. Nothing if it doesn't. */
export function TakenGear({ plan }: { plan: BuildEquipPlan | undefined }) {
  const { t, i18n } = useTranslation(['page_optimize', 'charNames_gen'])
  const taken = plan && takenPieces(plan)
  if (!taken?.size) return null
  // The language of the texts, which is English where a translation is missing
  const list = new Intl.ListFormat(i18n.resolvedLanguage)
  const pieces = list.formatToParts(taken.keys()).map(({ type, value }) => {
    if (type === 'literal') return value
    const key = value as CharacterKey
    return (
      <Trans
        key={key}
        t={t}
        i18nKey="takesFrom"
        count={taken.get(key)}
        values={{ agent: t(`charNames_gen:${key}`) }}
      />
    )
  })
  return (
    <Typography variant="body2">
      <Trans
        t={t}
        i18nKey="takesPieces"
        components={{ pieces: <>{pieces}</> }}
      />
    </Typography>
  )
}
