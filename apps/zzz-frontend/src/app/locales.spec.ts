import { i18n } from '@genshin-optimizer/zzz/i18n'
import de from '../../../../libs/common/localization/assets/locales/de/common.json'
import en from '../../../../libs/common/localization/assets/locales/en/common.json'
import home from '../../../../libs/zzz/localization/assets/locales/en/page_home.json'

it('loads English-only pages once and keeps shared translations localized', async () => {
  const files = new Map<string, object>([
    ['./assets/locales/en/page_home.json', home],
    ['./assets/locales/de/common.json', de],
    ['./assets/locales/en/common.json', en],
  ])
  const requests: string[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    requests.push(url)
    return files.has(url)
      ? Response.json(files.get(url))
      : new Response(null, { status: 404 })
  })
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })

  await i18n.changeLanguage('de-DE')
  expect(i18n.t('header:tabs.wengines')).toBe('W-Engines')
  expect(requests).toEqual([])
  await i18n.loadNamespaces(['page_home', 'common'])
  expect(i18n.t('page_home:quickLinksCard.title')).toBe('Quick Links')
  expect(i18n.t('common:inventory')).toBe('Inventar')
  await i18n.changeLanguage('ja-JP')
  expect(i18n.t('common:inventory')).toBe('Inventory')
  expect(requests.sort()).toEqual([...files.keys()].sort())
})
