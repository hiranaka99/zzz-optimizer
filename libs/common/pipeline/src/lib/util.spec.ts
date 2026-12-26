import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
} from 'node:fs'
import { join } from 'node:path'
import { workspaceRoot } from '@nx/devkit'
import { formatAndWriteFiles } from './util'

const tmp = join(workspaceRoot, 'tmp')
let dir: string
beforeEach(() => {
  mkdirSync(tmp, { recursive: true })
  dir = mkdtempSync(join(tmp, 'pipeline-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

it('formats every file and leaves unchanged ones untouched', async () => {
  const [a, b] = ['a.ts', 'b.ts'].map((name) => join(dir, 'new', name))
  await formatAndWriteFiles({ [a]: 'export const a="1";', [b]: 'let b' })
  expect(readFileSync(a, 'utf8')).toBe("export const a = '1'\n")

  for (const path of [a, b]) utimesSync(path, 1, 1)
  await formatAndWriteFiles({ [a]: "export const a = '1'", [b]: 'let c' })
  expect(statSync(a).mtimeMs).toBe(1000)
  expect(readFileSync(b, 'utf8')).toBe('let c\n')
})

it('writes nothing and reports the error if a file can’t be formatted', async () => {
  const [good, bad] = ['good.ts', 'bad.ts'].map((name) => join(dir, name))
  await expect(
    formatAndWriteFiles({ [good]: 'let a', [bad]: 'let = {' })
  ).rejects.toThrow(/exited with code 1/)
  expect(existsSync(good)).toBe(false)
  expect(readdirSync(dir)).toEqual([])
})
