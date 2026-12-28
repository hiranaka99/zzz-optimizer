import {
  type Document,
  DocumentDisplay,
  type UISheetElement,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { CardContent, Stack, Typography } from '@mui/material'

type DocumentStackProps = {
  documents: Document[]
  collapse?: boolean
}

export function DocumentStack({ documents, collapse }: DocumentStackProps) {
  return (
    <Stack spacing={1}>
      {documents.map((document, index) => (
        <DocumentDisplay
          key={index}
          document={document}
          typoVariant="body2"
          collapse={collapse}
        />
      ))}
    </Stack>
  )
}

export function GearSheetSection({
  title,
  documents,
  collapse,
}: DocumentStackProps & Pick<UISheetElement, 'title'>) {
  return (
    <CardContent>
      <Typography variant="subtitle1" component="h4">
        {title}
      </Typography>
      <DocumentStack documents={documents} collapse={collapse} />
    </CardContent>
  )
}
