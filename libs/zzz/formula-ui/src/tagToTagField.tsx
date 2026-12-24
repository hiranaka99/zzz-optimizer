import type { TagField } from '@genshin-optimizer/game-opt/sheet-ui'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { Box } from '@mui/material'
import { TagTitle } from './components/TagTitle'
import { st } from './sheetTranslate'

export function tagToTagField(tag: Tag): TagField {
  return {
    title: <TagTitle tag={tag} />,
    // Easy to mistake for Energy Regen, so every row says that it isn't (#773)
    ...(tag.q === 'enerGenRate_' && { subtitle: enerGenRateNote }),
    fieldRef: tag,
  }
}

const enerGenRateNote = (
  <>
    {' '}
    <Box
      component="span"
      sx={{ typography: 'caption', color: 'text.secondary' }}
    >
      {st('enerGenRateNote')}
    </Box>
  </>
)
