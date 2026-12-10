import { readdirSync, readFileSync } from 'node:fs'
import { dumpFile } from '@genshin-optimizer/common/pipeline'
import type { GenLocaleExecutorSchema } from './schema'

/*
 * Projects:
 * common: /libs/common/localization
 * zzz: /libs/zzz/localization
 */
type ProjNames = 'common' | 'zzz'
const projNames: ProjNames[] = ['common', 'zzz']
export const projRootPath = (cat: ProjNames) =>
  `${process.env['NX_WORKSPACE_ROOT']}/libs/${cat}/localization/`

export default async function runExecutor(_options: GenLocaleExecutorSchema) {
  // Load translation files from POEditor into the assets folder.
  const transDirPath = `${projRootPath('common')}Translated/`
  const localeDir = (cat: ProjNames) => `${projRootPath(cat)}assets/locales/`

  const files = readdirSync(transDirPath).filter((fn) => fn.includes('.json'))
  await Promise.all(
    files.map(async (file) => {
      const lang = file.split('.json')[0]
      const raw = readFileSync(transDirPath + file).toString()
      const json = JSON.parse(raw)
      Object.entries(json).forEach(([ns, entry]) => {
        const cat = projNames.find((p) => ns.startsWith(`${p}_`))
        if (!cat) return
        dumpFile(
          `${localeDir(cat)}${lang}/${ns.slice(cat.length + 1)}.json`,
          entry
        )
      })
    })
  )

  /**
   * put all manual(english) translation into one file, to upload to POEditor to update translations.
   * need append prefixes:
   *
   * common: XXX -> common_XXX
   * zzz XXX -> zzz_XXX
   */
  const main = {} as { [key: string]: object }

  function enToMain(enDir: string, prefix: string) {
    const jsonFiles = readdirSync(enDir).filter((fn) => fn.endsWith('.json'))

    jsonFiles.forEach((jfile) => {
      let filename = jfile.split('.json')[0]
      // only add prefix if the prefix was not appended
      if (!filename.startsWith(prefix)) filename = prefix + filename
      const raw = readFileSync(enDir + jfile).toString()
      const json = JSON.parse(raw)
      main[filename] = json
    })
  }
  projNames.forEach((cat) => enToMain(`${localeDir(cat)}en/`, `${cat}_`))
  // dump main file to common lib
  dumpFile(`${projRootPath('common')}/main_gen.json`, main)

  return { success: true }
}
