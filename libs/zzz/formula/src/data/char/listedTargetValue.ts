import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { type Calculator, own } from '../..'

export function listedTargetValue(
  calc: Calculator,
  key: CharacterKey,
  name: string
) {
  const view = calc.withTag({ src: key, dst: key })
  const target = view
    .listFormulas(own.listing.formulas)
    .find(({ tag }) => tag.name === name)
  if (!target) throw new Error(`Missing Optimize target ${key} / ${name}`)
  return view.compute(target).val
}
