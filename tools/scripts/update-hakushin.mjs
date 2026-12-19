import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

const data = 'libs/zzz/dm/HakushinData'
const importer = 'libs/zzz/dm/src/executors/gen-hakushin/hakushin.ts'
const versionLine = /^const VERSION = '(\d+\.\d+)'$/m

// Upstream uses bare major.minor subjects for releases, interspersed with
// fixes. Select a specific release commit even if master has moved past it.
export function findUpdate(history, pinned, source) {
  const current = source.match(versionLine)?.[1]
  if (!current) throw new Error('Cannot read the Hakushin importer version')
  const commits = history.trimEnd().split('\n')
  const index = commits.findIndex((line) => line.startsWith(`${pinned} `))
  if (index < 0) throw new Error('Pinned commit missing from upstream history')

  const releases = commits.map((line) =>
    line.match(/^([a-f0-9]{40}) (\d+\.\d+)$/)
  )
  const previous = releases.slice(index).find(Boolean)
  if (previous?.[2] !== current)
    throw new Error('Pinned data and importer versions disagree')

  const [, sha, version] = releases.find(Boolean)
  const [major, minor] = version.split('.').map(Number)
  const [oldMajor, oldMinor] = current.split('.').map(Number)
  if (major < oldMajor || (major === oldMajor && minor <= oldMinor)) return
  return {
    sha,
    version,
    source: source.replace(versionLine, `const VERSION = '${version}'`),
  }
}

if (import.meta.main) {
  const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8' }).trimEnd()
  const pinned = git('rev-parse', `HEAD:${data}`)
  const history = git('-C', data, 'log', '--first-parent', '--format=%H %s')
  const update = findUpdate(history, pinned, readFileSync(importer, 'utf8'))
  if (update) {
    git('-C', data, 'checkout', '--detach', update.sha)
    writeFileSync(importer, update.source)
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `version=${update.version}\nsha=${update.sha}\n`
    )
  } else {
    console.log('No new Hakushin release')
  }
}
