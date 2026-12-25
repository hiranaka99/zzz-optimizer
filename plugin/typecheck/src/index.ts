import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { type CreateNodes, createNodesFromFiles } from '@nx/devkit'

export const createNodesV2: CreateNodes = [
  '**/project.json',
  (configFiles, options, context) =>
    createNodesFromFiles(
      (configFile, _options, { workspaceRoot }) => {
        const root = dirname(configFile)
        // `tsconfig.json` itself only refers to these.
        const configs = readdirSync(join(workspaceRoot, root))
          .filter((name) => /^tsconfig\..+\.json$/.test(name))
          .sort()
        if (!configs.length) return {}
        // tools/scripts/check-typecheck-coverage.mjs reads the configs from it.
        const typecheck = {
          command: configs
            .map((config) => `tsc -p ${config} --noEmit {args}`)
            .join(' && '),
          options: { cwd: root },
          cache: true,
          inputs: [
            'default',
            '^production',
            '{workspaceRoot}/tsconfig.base.json',
            '{workspaceRoot}/types/**/*',
            '{workspaceRoot}/vitest.config.ts',
            { externalDependencies: ['typescript', '@typescript/native'] },
          ],
        }
        return { projects: { [root]: { targets: { typecheck } } } }
      },
      configFiles,
      options,
      context
    ),
]
