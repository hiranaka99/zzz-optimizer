import { isOutdated } from '@genshin-optimizer/zzz/db/outdated'
import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import Backend, { type HttpBackendOptions } from 'i18next-http-backend'
import { initReactI18next } from 'react-i18next'
import header from '../../localization/assets/locales/en/header.json'
import ui from '../../localization/assets/locales/en/ui.json'

// Non-English common.json files in libs/common/localization/assets/locales.
const translatedCommon = new Set(['de', 'fr', 'ko', 'pt', 'th', 'vi'])

export const languageCodeList = [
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

/**
 * @see: https://www.i18next.com/translation-function/essentials
 * @see: https://react.i18next.com/latest/using-with-hooks
 */
i18n
  // load translation using http ->
  // see /public/locales (i.e. https://github.com/i18next/react-i18next/tree/master/example/react/public/locales)
  // learn more: https://github.com/i18next/i18next-http-backend
  .use(Backend)
  // pass the i18n instance to react-i18next.
  .use(initReactI18next)
  // detect user language
  // learn more: https://github.com/i18next/i18next-browser-languageDetector
  .use(LanguageDetector)
  // Configure localization.
  .init<HttpBackendOptions>({
    // debug: process.env.NODE_ENV === "development",
    // Use English strings by default, if the current language does not include
    // the specified string.
    fallbackLng: 'en',
    // fallbackLng: 'dev', // Switch to this to force the fallback value on missing strings.

    // The shell is English-only. Mark it ready for every detected language
    // so react-i18next can render it synchronously, even while offline.
    supportedLngs: languageCodeList,
    ns: ['ui', 'header'],
    resources: Object.fromEntries(
      languageCodeList.map((language) => [language, { ui, header }])
    ),
    partialBundledLanguages: true,
    // Specify the default namespace.
    defaultNS: 'ui',

    // Only use the language code, skipping the region code.
    // For example, en-US becomes simply en.
    load: 'languageOnly',

    returnNull: false,

    detection: {
      // By default the detected language is saved at once. Leave the entry of a
      // newer version alone: this one may not have its language.
      caches: isOutdated() ? [] : ['localStorage'],
    },

    backend: {
      loadPath: ([language], [namespace]) => {
        // i18next already requests the English fallback. An empty path
        // skips unavailable variants without duplicating that request.
        if (
          language === 'en' ||
          (namespace === 'common' && translatedCommon.has(language))
        )
          return './assets/locales/{{lng}}/{{ns}}.json'
        return ''
      },
    },
    interpolation: {
      escapeValue: false, // react does interlopation already
      skipOnVariables: false, // Enables passing nested interpolation
    },
  })

// https://www.i18next.com/translation-function/formatting#adding-custom-format-function
i18n.services.formatter?.add('percent', (value, _lng, options) => {
  return (value * 100).toFixed(options.fixed)
})
i18n.services.formatter?.add('fixed', (value, _lng, options) => {
  return value.toFixed(options.fixed)
})

// Called by lazy route modules before React renders their first component.
// Empty bundles let English-only strings fall back without suspending on a
// missing variant. Keep real translations available to the HTTP backend.
export function registerEnglish(resources: Record<string, object>) {
  for (const [ns, strings] of Object.entries(resources)) {
    for (const language of languageCodeList) {
      if (ns === 'common' && translatedCommon.has(language)) continue
      i18n.addResourceBundle(language, ns, language === 'en' ? strings : {})
    }
  }
}

export { i18n }
