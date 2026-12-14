import { DocumentDisplay } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  AnomalyTiming,
  anomalyDocuments,
} from '@genshin-optimizer/zzz/formula-ui'
import { Box } from '@mui/system'

export function AnomalySection() {
  return (
    <Box>
      {anomalyDocuments.map((doc, index) => (
        <DocumentDisplay key={index} document={doc} />
      ))}
      <AnomalyTiming />
    </Box>
  )
}
