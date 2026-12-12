import { spawn } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { workspaceRoot } from '@nx/devkit'

/**
 * Formats text, returns formatted text. This function does not write directly to the provided file path.
 * File path is only used for determining type of parser
 * @param path Full path to file to get formatted, used for formatter to determine parser type
 * @param text Contents to be formatted
 */
export async function formatText(path: string, text: string): Promise<string> {
  // Use a synthetic filename even for paths excluded by the repository config.
  const stdinFilePath = join(workspaceRoot, `temp${extname(path)}`)
  return runBiome([`--stdin-file-path=${stdinFilePath}`], text)
}

function runBiome(args: string[], input?: string): Promise<string> {
  const biomePath = join(
    workspaceRoot,
    'node_modules',
    '@biomejs',
    'biome',
    'bin',
    'biome'
  )
  const biomeConfigPath = join(workspaceRoot, 'biome.json')
  return new Promise((resolve, reject) => {
    const spawnedProcess = spawn(process.execPath, [
      biomePath,
      'check',
      `--config-path=${biomeConfigPath}`,
      '--fix',
      ...args,
    ])

    let data = ''
    let error = ''

    spawnedProcess.stdout.setEncoding('utf8').on('data', (chunk) => {
      data += chunk
    })

    spawnedProcess.stderr.setEncoding('utf8').on('data', (err) => {
      error += err
    })

    spawnedProcess.on('close', (code: number | null) => {
      if (code === 0) {
        resolve(data)
      } else {
        reject(new Error(`Process exited with code ${code}: ${error}`))
      }
    })

    spawnedProcess.on('error', reject)
    spawnedProcess.stdin.on('error', reject)
    spawnedProcess.stdin.end(input)
  })
}

export function writeFileIfChanged(filename: string, content: string | Buffer) {
  const bytes = typeof content === 'string' ? Buffer.from(content) : content
  if (existsSync(filename) && readFileSync(filename).equals(bytes)) return
  mkdirSync(dirname(filename), { recursive: true })
  writeFileSync(filename, bytes)
}

/** Format the whole batch before publishing any output. */
export async function formatAndWriteFiles(
  files: Record<string, string>,
  header = ''
) {
  const entries = Object.entries(files)
  if (!entries.length) return
  const tmp = join(workspaceRoot, 'tmp')
  mkdirSync(tmp, { recursive: true })
  const dir = mkdtempSync(join(tmp, 'biome-'))
  try {
    const staged = entries.map(([filename, source], i) => {
      const path = join(dir, `${i}${extname(filename)}`)
      writeFileSync(path, source)
      return { filename, path }
    })
    // tmp is gitignored. Only give Biome our private staging directory.
    await runBiome(['--vcs-enabled=false', dir])
    for (const { filename, path } of staged) {
      writeFileIfChanged(filename, header + readFileSync(path, 'utf8'))
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export function dumpFile(filename: string, obj: unknown, print = false) {
  writeFileIfChanged(filename, JSON.stringify(obj, undefined, 2))
  if (print) console.log('Generated JSON at', filename)
}
export async function dumpPrettyFile(filename: string, obj: unknown) {
  const fileStr = await formatText(filename, JSON.stringify(obj))
  writeFileIfChanged(filename, fileStr)
}

/**
 * Generate index file(index.ts) using a object as the directory structure, starting from a path.
 * @param obj That defines the structure, with leaves being strings for filenames.
 * @param path The starting path
 * @returns
 */
export async function generateIndexFromObj(obj: object, path: string) {
  const files: Record<string, string> = {}
  collectIndexes(obj, path, files)
  // Keep the header outside Biome's import sorting to preserve the original bytes.
  await formatAndWriteFiles(files, '// This is a generated index file.\n')
}

function collectIndexes(
  obj: object,
  path: string,
  files: Record<string, string>
) {
  const keys = Object.keys(obj)
  if (!keys.length) return
  const isImg = typeof Object.values(obj)[0] === 'string'
  // generate a index.ts using keys
  const imports = Object.entries(obj)
    .map(([k, v]) => `import ${k} from './${isImg ? `${v}.png` : k}'`)
    .join('\n')
  const dataContent = keys
    .sort()
    .map((k) => `  ${k},`)
    .join('\n')

  files[`${path}/index.ts`] = `
${imports}

const data = {
${dataContent}
} as const
export default data
`
  for (const [key, val] of Object.entries(obj)) {
    if (typeof val === 'object') collectIndexes(val, `${path}/${key}`, files)
  }
}
