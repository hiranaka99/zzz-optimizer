import type { BuildEquipPlan, SavedBuild } from '@genshin-optimizer/zzz/db'
import type { TFunction } from 'i18next'

type T = TFunction<'page_optimize'>

export const savedTime = (t: T, date: number) =>
  date ? new Date(date).toLocaleString() : t('unknownTime')

export const slotNames = (t: T, slots: BuildEquipPlan['kept']) =>
  slots
    .map((slot) =>
      slot === 'wengine' ? t('wengine') : t('discSlot', { slot })
    )
    .join(', ')

/** The date tells Before copies apart, also in the names of buttons. */
export const savedBuildName = (
  t: T,
  { name, automatic, savedDate }: SavedBuild
) =>
  automatic
    ? t('savedCopy', { date: savedTime(t, savedDate) })
    : name || t('unnamedBuild')
