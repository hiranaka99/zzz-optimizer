import { i18n } from '@genshin-optimizer/zzz/i18n'
import '@genshin-optimizer/zzz/page-home'
import '@genshin-optimizer/zzz/page-wengines'
import de from '../../../../libs/common/localization/assets/locales/de/common.json'

it('serves route strings offline and fetches only available common translations', async () => {
  const files = new Map<string, object>([
    ['./assets/locales/de/common.json', de],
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
  expect(i18n.t('ui:liveImport.lockedInventory')).toContain(
    'Live Import manages this inventory'
  )
  expect(i18n.t('page_home:quickLinksCard.title')).toBe('Quick Links')
  await i18n.loadNamespaces(['page_wengine', 'disc', 'common', 'charNames_gen'])
  expect(i18n.t('page_wengine:wengineFilterTitle')).toBe('W-Engine filters')
  expect(i18n.t('disc:rank')).toBe('Rank')
  expect(i18n.t('common:inventory')).toBe('Inventar')
  await i18n.changeLanguage('ja-JP')
  expect(i18n.t('common:inventory')).toBe('Inventory')
  expect(requests.sort()).toEqual([...files.keys()].sort())
})
