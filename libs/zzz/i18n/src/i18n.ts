import { isOutdated } from '@genshin-optimizer/zzz/db/outdated'
import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import Backend, { type HttpBackendOptions } from 'i18next-http-backend'
import { initReactI18next } from 'react-i18next'
import header from '../../localization/assets/locales/en/header.json'
import ui from '../../localization/assets/locales/en/ui.json'

// Keep browser locales for sorting and formatting even when the text is English.
const languages = [
  'chs',
  'cht',
  'de',
  'en',
  'es',
  'fr',
  'id',
  'it',
  'ja',
  'ko',
  'pt',
  'ru',
  'th',
  'tr',
  'vi',
]

i18n
  .use(Backend)
  .use(initReactI18next)
  .use(LanguageDetector)
  .init<HttpBackendOptions>({
    fallbackLng: 'en',
    supportedLngs: languages,
    load: 'languageOnly',
    // The shell must render synchronously even when a route fails offline.
    ns: ['ui', 'header'],
    defaultNS: 'ui',
    resources: Object.fromEntries(
      languages.map((language) => [language, { ui, header }])
    ),
    partialBundledLanguages: true,
    returnNull: false,
    detection: {
      // An outdated tab must leave the newer version's preference alone.
      caches: isOutdated() ? [] : ['localStorage'],
    },
    backend: {
      // Only generated English descriptions are fetched on demand.
      loadPath: ([language]) =>
        language === 'en' ? './assets/locales/en/{{ns}}.json' : '',
    },
    interpolation: {
      escapeValue: false,
      skipOnVariables: false,
    },
  })

i18n.services.formatter?.add('percent', (value, _lng, options) => {
  return (value * 100).toFixed(options.fixed)
})
i18n.services.formatter?.add('fixed', (value, _lng, options) => {
  return value.toFixed(options.fixed)
})

// Mark bundled namespaces ready for the active locale and its English
// fallback before React renders the route. Other locales load on switching.
export function registerEnglish(resources: Record<string, object>) {
  for (const [ns, strings] of Object.entries(resources)) {
    for (const language of i18n.languages)
      i18n.addResourceBundle(language, ns, language === 'en' ? strings : {})
  }
}

export { i18n }
