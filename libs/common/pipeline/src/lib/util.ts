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

export function writeFileIfChanged(filename: string, content: string) {
  if (existsSync(filename) && readFileSync(filename, 'utf8') === content) return
  mkdirSync(dirname(filename), { recursive: true })
  writeFileSync(filename, content)
}

/** Format the whole batch before publishing any output. */
export async function formatAndWriteFiles(files: Record<string, string>) {
  const tmp = join(workspaceRoot, 'tmp')
  mkdirSync(tmp, { recursive: true })
  const dir = mkdtempSync(join(tmp, 'biome-'))
  try {
    const staged = Object.entries(files).map(([filename, source], i) => {
      const path = join(dir, `${i}${extname(filename)}`)
      writeFileSync(path, source)
      return { filename, path }
    })
    // tmp is gitignored. Only give Biome our private staging directory.
    await runBiome(['--vcs-enabled=false', dir])
    for (const { filename, path } of staged) {
      writeFileIfChanged(filename, readFileSync(path, 'utf8'))
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export function dumpFile(filename: string, obj: unknown, print = false) {
  mkdirSync(dirname(filename), { recursive: true })
  const fileStr = JSON.stringify(obj, undefined, 2)
  writeFileSync(filename, fileStr)
  if (print) console.log('Generated JSON at', filename)
}
export async function dumpPrettyFile(filename: string, obj: unknown) {
  mkdirSync(dirname(filename), { recursive: true })
  const fileStr = await formatText(filename, JSON.stringify(obj))

  writeFileSync(filename, fileStr)
}

/**
 * Generate index file(index.ts) using a object as the directory structure, starting from a path.
 * @param obj That defines the structure, with leaves being strings for filenames.
 * @param path The starting path
 * @returns
 */
export async function generateIndexFromObj(obj: object, path: string) {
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

  const indexContent = `
${imports}

const data = {
${dataContent}
} as const
export default data
`
  const formatted =
    '// This is a generated index file.\n' +
    (await formatText(`${path}/index.ts`, indexContent))
  mkdirSync(path, { recursive: true })
  writeFileSync(`${path}/index.ts`, formatted)

  await Promise.all(
    Object.entries(obj).map(async ([key, val]) => {
      if (typeof val === 'object')
        await generateIndexFromObj(val, `${path}/${key}`)
    })
  )
}
