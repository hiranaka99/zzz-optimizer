import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { theme } from '@genshin-optimizer/zzz/theme'
import { getContrastRatio } from '@mui/material'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

function compositeOver(foreground: string, backgroundHex: string) {
  const match = foreground.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/
  )
  if (!match) return foreground
  const [r, g, b] = match.slice(1, 4).map(Number)
  const a = match[4] !== undefined ? Number(match[4]) : 1
  const hex = backgroundHex.replace('#', '')
  const [br, bg, bb] = [0, 2, 4].map((i) =>
    Number.parseInt(hex.slice(i, i + 2), 16)
  )
  return `rgb(${Math.round(r * a + br * (1 - a))}, ${Math.round(g * a + bg * (1 - a))}, ${Math.round(b * a + bb * (1 - a))})`
}

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue
      walkTsx(full, out)
    } else if (
      entry.name.endsWith('.tsx') &&
      !/\.(test|spec)\.tsx$/.test(entry.name)
    ) {
      out.push(full)
    }
  }
  return out
}

function hasDottedStringLiteral(node: ts.Node): string | undefined {
  if (
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
    /^[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+$/.test(node.text)
  ) {
    return node.text
  }
  return ts.forEachChild(node, hasDottedStringLiteral)
}

describe('Typography color handling (#835)', () => {
  it('meets WCAG AA contrast (4.5:1) for fixed Typography colors on all ZZZ surfaces', () => {
    const surfaces = [
      theme.palette.background.default,
      theme.palette.contentDark.main,
      theme.palette.contentNormal.main,
      theme.palette.contentLight.main,
      theme.palette.contentZzz.main,
    ]
    const colors = [
      theme.palette.text.primary,
      theme.palette.text.secondary,
      theme.palette.warning.main,
      theme.palette.warning.light,
    ]

    for (const fg of colors) {
      for (const bg of surfaces) {
        const effectiveFg = compositeOver(fg, bg)
        expect(
          getContrastRatio(effectiveFg, bg),
          `${fg} on ${bg}`
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('does not pass dotted palette strings to Typography color prop in ZZZ code', () => {
    const repoRoot = join(__dirname, '../../../..')
    const roots = [
      join(repoRoot, 'libs/zzz'),
      join(repoRoot, 'apps/zzz-frontend/src'),
    ]
    const violations: string[] = []

    for (const root of roots) {
      for (const file of walkTsx(root)) {
        const source = readFileSync(file, 'utf8')
        const sf = ts.createSourceFile(
          file,
          source,
          ts.ScriptTarget.Latest,
          true,
          ts.ScriptKind.TSX
        )
        const visit = (node: ts.Node) => {
          if (
            (ts.isJsxOpeningElement(node) ||
              ts.isJsxSelfClosingElement(node)) &&
            node.tagName.getText(sf) === 'Typography'
          ) {
            for (const prop of node.attributes.properties) {
              if (
                ts.isJsxAttribute(prop) &&
                prop.name.getText(sf) === 'color' &&
                prop.initializer
              ) {
                const dotted = hasDottedStringLiteral(prop.initializer)
                if (dotted) {
                  const { line } = sf.getLineAndCharacterOfPosition(
                    prop.getStart(sf)
                  )
                  violations.push(
                    `${relative(repoRoot, file).replace(/\\/g, '/')}:${line + 1} color=${prop.initializer.getText(sf)}`
                  )
                }
              }
            }
          }
          ts.forEachChild(node, visit)
        }
        visit(sf)
      }
    }

    expect(violations).toEqual([])
  })
})
