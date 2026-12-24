import type { SavedBuild } from '@genshin-optimizer/zzz/db'
import type { TFunction } from 'i18next'

type T = TFunction<'page_optimize'>

export const savedTime = (t: T, date: number) =>
  date ? new Date(date).toLocaleString() : t('unknownTime')

/** The date tells automatic copies apart, also in the names of buttons. */
export const savedBuildName = (
  t: T,
  { name, automatic, savedDate }: SavedBuild
) =>
  automatic
    ? t('savedCopy', { date: savedTime(t, savedDate) })
    : name || t('unnamedBuild')
