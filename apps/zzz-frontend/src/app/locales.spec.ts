import { i18n } from '@genshin-optimizer/zzz/i18n'

it('keeps bundled route labels ready offline and loads generated descriptions only in English', async () => {
  const requests: string[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    requests.push(url)
    return Response.json({})
  })
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })

  await i18n.changeLanguage('de-DE')
  await import('@genshin-optimizer/zzz/page-home')
  await import('@genshin-optimizer/zzz/page-wengines')
  for (const ns of [
    'page_home',
    'page_wengine',
    'disc',
    'common',
    'charNames_gen',
  ])
    expect(i18n.hasLoadedNamespace(ns), ns).toBe(true)
  expect(i18n.t('header:tabs.wengines')).toBe('W-Engines')
  expect(i18n.t('ui:liveImport.lockedInventory')).toContain(
    'Live Import manages this inventory'
  )
  expect(i18n.t('page_home:quickLinksCard.title')).toBe('Quick Links')
  expect(i18n.t('page_wengine:wengineFilterTitle')).toBe('W-Engine filters')
  expect(i18n.t('disc:rank')).toBe('Rank')
  expect(i18n.t('common:inventory')).toBe('Inventar')

  await i18n.changeLanguage('ja-JP')
  expect(i18n.resolvedLanguage).toBe('ja')
  expect(i18n.t('common:inventory')).toBe('Inventory')
  expect(requests).toEqual([])

  await i18n.loadNamespaces('tooltips_gen')
  expect(requests).toEqual(['./assets/locales/en/tooltips_gen.json'])
})
