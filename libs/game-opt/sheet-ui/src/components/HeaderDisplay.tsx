import { CardHeaderCustom } from '@genshin-optimizer/common/ui'
import { Divider } from '@mui/material'
import { createContext, useContext } from 'react'
import type { Document, Header } from '../types'

export type DocumentHeading = 'h3' | 'h4' | 'h5' | 'h6'
export const DocumentGroupContext = createContext<DocumentHeading | undefined>(
  undefined
)

export function HeaderDisplay({
  header,
  hideDivider,
  compact = false,
}: {
  header: Header
  hideDivider?: boolean | ((section: Document) => boolean)
  compact?: boolean
}) {
  const { icon, text: title, additional: action } = header
  const heading = useContext(DocumentGroupContext)

  return (
    <>
      <CardHeaderCustom
        avatar={icon}
        title={title}
        action={action}
        compact={compact}
        titleComponent={heading}
      />
      {!hideDivider && <Divider />}
    </>
  )
}
