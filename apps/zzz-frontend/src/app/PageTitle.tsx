import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useMatch } from 'react-router-dom'
import { headerTabs } from './Header'

// The Agents' names arrive with the first page that needs them. Until then the
// title does without, rather than load them a second time.
const withLateNames = { bindI18nStore: 'added' }

/**
 * Names the open page in the browser tab. It only goes by the address, so that
 * a page which is loading or has failed is named too.
 */
export function PageTitle() {
  const { t } = useTranslation('header', withLateNames)
  const { page, '*': rest } = useMatch('/:page/*')?.params ?? {}
  const agent = rest?.replace(/\/+$/, '')
  const tab = headerTabs.find(({ value }) => value === page)
  const exists =
    !agent ||
    ((page === 'optimize' || page === 'characters') &&
      allCharacterKeys.some((key) => key === agent))

  const names = [t('ui:pageTitle')]
  if (tab && exists) {
    if (agent && page === 'optimize')
      names.unshift(t(`charNames_gen:${agent}`, { defaultValue: '' }))
    names.unshift(t(tab.i18Key))
  }
  const title = names.filter(Boolean).join(' - ')
  useEffect(() => {
    document.title = title
  }, [title])
  return null
}
