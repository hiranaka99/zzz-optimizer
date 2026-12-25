// Fails for every tracked TypeScript file that no `typecheck` target checks, so
// a new library or test can't be left out without anyone noticing.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { createProjectGraphAsync } from '@nx/devkit'
import ts from 'typescript'

const root = resolve(import.meta.dirname, '../..')
const checked = new Set()
const { nodes } = await createProjectGraphAsync({ exitOnError: true })
for (const { data } of Object.values(nodes)) {
  const { command = '', cwd = '.' } = data.targets?.typecheck?.options ?? {}
  const dir = resolve(root, cwd)
  for (const [, name] of command.matchAll(/\btsc -p (\S+)/g)) {
    const path = resolve(dir, name)
    const { config, error } = ts.readConfigFile(path, ts.sys.readFile)
    if (error) throw new Error(`${path}: ${error.messageText}`)
    const { fileNames } = ts.parseJsonConfigFileContent(config, ts.sys, dir)
    for (const file of fileNames) checked.add(resolve(file))
  }
}

const missing = execFileSync('git', ['ls-files', '*.ts', '*.tsx', '*.[cm]ts'], {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 1 << 26,
})
  .split('\n')
  // `skipLibCheck` skips declaration files, so being included means nothing.
  .filter((file) => file && !/\.d\.[cm]?ts$/.test(file))
  .filter((file) => !checked.has(resolve(root, file)))
if (missing.length)
  console.error(
    `No typecheck target covers these files. Include each one in a tsconfig.*.json next to its project's project.json:\n${missing.join('\n')}`
  )
process.exit(missing.length ? 1 : 0)
