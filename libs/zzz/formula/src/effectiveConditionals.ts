import { type AnyNode, calculation } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { ICharacter } from '@genshin-optimizer/zzz/schema'
import { loadedSheetEntries } from './data/runtime'
import type { Tag, TagMapNodeEntries } from './data/util'

type Unlocks = Pick<ICharacter, 'mindscape' | 'potential'>

/** What is left of a formula once the Mindscape and Potential are known */
type Rest = {
  /** Its value, if nothing else decides it. Then it needs no conditionals. */
  value?: number | string
  /** The lowest value it can have, where that is known */
  min?: number
  /** The sheet's own conditionals that it still depends on */
  conditionals: ReadonlySet<string>
}
const none: ReadonlySet<string> = new Set()

/**
 * The conditionals of an Agent's sheet that can change something at a Mindscape
 * and Potential. The others are only read behind a lock on a higher one, so that
 * setting them does nothing. Whether the squad or the target fits doesn't count.
 *
 * It follows the formulas of the sheet instead of its texts, so it holds for
 * every Agent, however a sheet writes its locks.
 * @throws if the sheet isn't loaded, see `loadFormulaSheets`
 */
export function effectiveConditionals(
  key: CharacterKey,
  unlocks: Unlocks
): ReadonlySet<string> {
  const entries = loadedSheetEntries(key)
  if (!entries) throw new Error(`The sheet of ${key} isn't loaded`)
  const rest = restWith(key, unlocks)
  const locked = lockedFormulas(entries, rest)
  return new Set(
    entries.flatMap(({ tag: { name }, value }) =>
      value.op === 'reread' || (name && locked.has(name))
        ? []
        : [...rest(value).conditionals]
    )
  )
}

/** The hits and buffs that the sheet doesn't list for now */
function lockedFormulas(
  entries: TagMapNodeEntries,
  rest: (node: AnyNode) => Rest
) {
  const listed = new Map<string, boolean>()
  for (const { tag, value } of entries) {
    if (tag.qt !== 'listing' || value.op !== 'tag') continue
    const { name } = value.tag as Tag
    // A listing is empty while its formula is unavailable.
    if (name) listed.set(name, listed.get(name) || rest(value).value !== '')
  }
  return new Set([...listed].flatMap(([name, on]) => (on ? [] : [name])))
}

function restWith(key: CharacterKey, unlocks: Unlocks) {
  const known = new Map<AnyNode, Rest>()
  const rest = (node: AnyNode): Rest => {
    let result = known.get(node)
    if (!result) {
      result = resolve(node)
      known.set(node, result)
    }
    return result
  }
  const open = (parts: readonly Rest[]): Rest => ({
    conditionals: new Set(
      parts.flatMap(({ conditionals }) => [...conditionals])
    ),
  })
  const constant = (value: number | string): Rest => ({
    value,
    conditionals: none,
  })
  const isKnown = (parts: readonly Rest[]) =>
    parts.every(({ value }) => value !== undefined)

  function resolve(node: AnyNode): Rest {
    switch (node.op) {
      case 'const':
        return constant(node.ex)
      case 'read': {
        const { sheet, qt, q } = node.tag as Tag
        if (qt === 'char' && (q === 'mindscape' || q === 'potential'))
          return constant(unlocks[q])
        return {
          conditionals:
            qt === 'cond' && sheet === key && q ? new Set([q]) : none,
        }
      }
      case 'sum':
      case 'prod':
      case 'min':
      case 'max':
      case 'sumfrac': {
        const x = node.x.map(rest)
        if (isKnown(x))
          return constant(
            calculation.arithmetic[node.op](
              x.map(({ value }) => value as number)
            )
          )
        if (node.op === 'prod' && x.some(({ value }) => value === 0))
          return constant(0)
        return open(x)
      }
      case 'thres':
      case 'match':
      case 'lookup': {
        const br = node.br.map(rest)
        if (isKnown(br))
          return rest(
            node.x[
              calculation.branching[node.op](
                br.map(({ value }) => value!),
                node.ex
              )
            ]!
          )
        // A lock can depend on a setting, and be closed with each choice of it.
        const [{ value }, lock] = br as [Rest, Rest?]
        if (
          node.op === 'thres' &&
          (value as number) < (lock!.min ?? Number.NEGATIVE_INFINITY)
        )
          return rest(node.x[1]!)
        const x = node.x.map(rest)
        // Whatever decides between them makes no difference.
        if (isKnown(x) && x.every(({ value }) => value === x[0]!.value))
          return x[0]!
        return open([...br, ...x])
      }
      case 'subscript': {
        const index = rest(node.br[0]!)
        return index.value === undefined
          ? { ...index, min: Math.min(...(node.ex as number[])) }
          : constant(node.ex[index.value as number]!)
      }
      case 'tag':
        return rest(node.x[0]!)
      case 'dtag':
      case 'custom':
        return open([...node.br, ...node.x].map(rest))
      case 'vtag':
        return { conditionals: none }
    }
  }
  return rest
}
