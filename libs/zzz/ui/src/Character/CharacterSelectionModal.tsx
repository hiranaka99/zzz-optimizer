import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { lazy, Suspense } from 'react'
import { CharacterDialog } from './CharacterDialog'
import { CharacterLoading } from './CharacterLoading'

const CharacterSingleSelectionModalBody = lazy(() =>
  import('./CharacterSelectionModalBody.js').then(
    ({ CharacterSingleSelectionModalBody }) => ({
      default: CharacterSingleSelectionModalBody,
    })
  )
)

export type CharacterSingleSelectionModalProps = {
  title?: string
  show: boolean
  onHide: () => void
  onSelect: (cKey: CharacterKey | null) => void
  newFirst?: boolean
  showNone?: boolean
  characterFilter?: (ck: CharacterKey) => boolean
}

export function CharacterSingleSelectionModal(
  props: CharacterSingleSelectionModalProps
) {
  return props.show ? (
    <CharacterDialog title={props.title} onClose={props.onHide}>
      <Suspense fallback={<CharacterLoading />}>
        <CharacterSingleSelectionModalBody {...props} />
      </Suspense>
    </CharacterDialog>
  ) : null
}
