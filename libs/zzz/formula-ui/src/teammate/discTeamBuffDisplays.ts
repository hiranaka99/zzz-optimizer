import type {
  Document,
  UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import type { DiscSheet } from '../disc/components/discSheet'
import { discUiSheets } from '../disc/sheets'

export type DiscDisplay = {
  setKey: DiscSetKey
  pieces: {
    piece: keyof DiscSheet
    title: UISheetElement['title']
    documents: Document[]
  }[]
}

export function discDisplaysFromSets(
  sets: Partial<Record<DiscSetKey, number>>,
  filterTeamBuffDocuments: (documents: Document[]) => Document[]
): DiscDisplay[] {
  return Object.entries(sets).flatMap(([setKey, count]) => {
    const pieces = Object.entries(discUiSheets[setKey]).flatMap(
      ([piece, section]) => {
        if (count < Number(piece)) return []
        const documents = filterTeamBuffDocuments(section.documents)
        return documents.length
          ? [{ piece, title: section.title, documents }]
          : []
      }
    )
    return pieces.length ? [{ setKey, pieces }] : []
  })
}
