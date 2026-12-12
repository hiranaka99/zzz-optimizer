import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { lazy, Suspense, useEffect, useRef } from 'react'

export * from './DiscEditorSnackbarContext'

const Editor = lazy(() =>
  import('./DiscEditor.js').then(({ DiscEditorBody }) => ({
    default: DiscEditorBody,
  }))
)

export type DiscEditorProps = {
  disc: Partial<ICachedDisc>
  show: boolean
  allowUpload?: boolean
  onShow: () => void
  onClose: () => void
  allowEmpty?: boolean
  disableSet?: boolean
  fixedSlotKey?: DiscSlotKey
  cancelEdit?: () => void
}

type Upload = (files: File[]) => void

export function DiscEditor(props: DiscEditorProps) {
  const { allowUpload, onShow, show } = props
  const pending = useRef<File[]>([])
  const upload = useRef<Upload | null>(null)

  useEffect(() => {
    if (!allowUpload) return
    const paste = (event: ClipboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      )
        return

      // Clipboard files can only be read synchronously during the paste event.
      const files = Array.from(event.clipboardData?.files ?? []).filter(
        (file) => file.type.startsWith('image/')
      )
      if (!files.length) return
      if (upload.current) upload.current(files)
      else {
        pending.current.push(...files)
        if (!show) onShow()
      }
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [allowUpload, onShow, show])

  if (!show) return null
  return (
    <Suspense fallback={null}>
      <Editor {...props} pending={pending} upload={upload} />
    </Suspense>
  )
}
