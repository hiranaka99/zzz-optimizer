import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { type Calculator, own } from '../..'

export function listedTargets(calc: Calculator, key: CharacterKey) {
  return calc.withTag({ src: key, dst: key }).listFormulas(own.listing.formulas)
}

/** Keep the sheet's listing order and duplicate names across dimensions. */
export function listedTargetNames(calc: Calculator, key: CharacterKey) {
  return listedTargets(calc, key).map(({ tag }) => tag.name)
}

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
