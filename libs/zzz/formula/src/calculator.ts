import type { CalcMeta as CalcMetaBase } from '@genshin-optimizer/game-opt/engine'
import { Calculator as Base } from '@genshin-optimizer/game-opt/engine'
import { createFilterDebug } from '@genshin-optimizer/game-opt/formula'
import { DebugCalculator } from '@genshin-optimizer/pando/engine'
import { allDiscSetKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import type { Read, Tag } from './data/util'
import { enemyTag, hitDmgMultQs, ownTag, tagStr } from './data/util'

export type CalcMeta = CalcMetaBase<Tag, never>

export class Calculator extends Base<Tag, never> {
  protected override keepsZeroTerm(total: number, term: CalcMeta): boolean {
    // Frost Vortex has a zero Base, and at expiry the entire hit is zero.
    if (term.tag?.q === hitDmgMultQs.base) return true
    // The Impact bonus and the time term still explain how the hit scales
    // below the threshold and after expiry.
    if (
      term.ops.some(
        ({ meta: { tag } }) =>
          tag?.q === hitDmgMultQs.cap ||
          tag?.q === hitDmgMultQs.remainingTime ||
          (tag?.q === 'anomalyDmgBase' && tag.damageType1 === 'vortex')
      )
    )
      return true
    return super.keepsZeroTerm(total, term)
  }

  override toDebug(): DebugCalculator {
    return new DebugCalculator(
      this,
      tagStr,
      createFilterDebug([...allWengineKeys, ...allDiscSetKeys])
    )
  }
  override defaultAccu(tag: Tag): Read['ex'] {
    const { qt, q } = tag
    if (!qt || !q) return
    switch (tag.et) {
      case 'own':
      case 'target':
        return (ownTag as any)[qt]?.[q]?.accu
      case 'enemy':
        return (enemyTag as any)[qt]?.[q]?.accu
      case 'team':
        // everything else should provide explicit `accu`
        if (qt === 'common' && q === 'count') return 'sum'
        throw new Error('non-explicit team value accumulator')
    }
    return
  }
}
