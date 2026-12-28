import type { IFormulaData } from '@genshin-optimizer/game-opt/engine'
import type { Field, TagField } from '@genshin-optimizer/game-opt/sheet-ui'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { Box } from '@mui/material'
import type { ReactNode } from 'react'
import { TagTitle } from './components/TagTitle'
import { st } from './sheetTranslate'

export function tagToTagField(
  tag: Tag,
  title: ReactNode = <TagTitle tag={tag} />
): TagField {
  return {
    title,
    // Easy to mistake for Energy Regen, so every row says that it isn't (#773)
    ...(tag.q === 'enerGenRate_' && { subtitle: enerGenRateNote }),
    fieldRef: tag,
  }
}

export function fieldForBuff(buff: IFormulaData<Tag>) {
  return tagToTagField(buff.tag)
}

export const durationField = (fieldValue: ReactNode): Field => ({
  title: st('duration'),
  fieldValue,
})

export const cooldownField = (fieldValue: ReactNode): Field => ({
  title: st('cd'),
  fieldValue,
})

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
