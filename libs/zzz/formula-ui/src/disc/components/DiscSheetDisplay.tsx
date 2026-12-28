import { ImgIcon } from '@genshin-optimizer/common/ui'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { ZCard } from '@genshin-optimizer/zzz/ui/card'
import { DiscSetName } from '@genshin-optimizer/zzz/ui/disc'
import { Box, CardHeader, Divider, Stack, Typography } from '@mui/material'
import { GearSheetSection } from '../../components/GearSheetSection'
import { discUiSheets } from '../sheets'

export function DiscSheetDisplay({
  setKey,
  fade2 = false,
  fade4 = false,
}: {
  setKey: DiscSetKey
  fade2?: boolean
  fade4?: boolean
}) {
  const discSheet = discUiSheets[setKey]
  return (
    <ZCard bgt="light" sx={{ height: '100%' }}>
      <CardHeader
        title={
          <Typography variant="body2" component="h3">
            <DiscSetName setKey={setKey} />
          </Typography>
        }
        avatar={<ImgIcon src={discDefIcon(setKey)} size={2} />}
      />
      <Stack divider={<Divider />}>
        {Object.entries(discSheet).map(([key, section]) => (
          <Box
            key={key}
            data-set-pieces={key}
            sx={{
              opacity: (key === '2' ? fade2 : fade4) ? 0.7 : 1,
            }}
          >
            <GearSheetSection {...section} collapse={key !== '2'} />
          </Box>
        ))}
      </Stack>
    </ZCard>
  )
}
