import type {
  Document,
  UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { trans } from '../../util'
import { PhaseWrapper } from './PhaseWrapper'

/** The sheet of a W-Engine: the text of its current phase, then `documents` */
export function wengineSheet(
  key: WengineKey,
  documents: Document[] = []
): UISheetElement {
  const [chg] = trans('wengine', key)
  return {
    title: chg('phase'),
    documents: [
      {
        type: 'text',
        text: (
          <PhaseWrapper wKey={key}>
            {(phase) => chg(`phaseDescs.${phase - 1}`)}
          </PhaseWrapper>
        ),
      },
      ...documents,
    ],
  }
}
