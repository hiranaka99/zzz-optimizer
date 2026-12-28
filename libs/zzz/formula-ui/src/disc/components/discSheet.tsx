import type {
  Document,
  UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { trans } from '../../util'
import { Set2Display, Set4Display } from './SetDisplay'

export type DiscSheet = Record<'2' | '4', UISheetElement>

/** The sheet of a Drive Disc set: the text of each effect, then its `documents` */
export function discSheet(
  key: DiscSetKey,
  documents: Partial<Record<keyof DiscSheet, Document[]>>
): DiscSheet {
  const [chg] = trans('disc', key)
  return {
    2: {
      title: <Set2Display />,
      documents: [
        { type: 'text', text: chg('desc2') },
        ...(documents[2] ?? []),
      ],
    },
    4: {
      title: <Set4Display />,
      documents: [
        { type: 'text', text: chg('desc4') },
        ...(documents[4] ?? []),
      ],
    },
  }
}
