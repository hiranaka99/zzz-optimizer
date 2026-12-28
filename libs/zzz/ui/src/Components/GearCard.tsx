import { BootstrapTooltip, CardThemed } from '@genshin-optimizer/common/ui'
import {
  type LocationKey,
  type Raritykey,
  rarityColor,
  type StatKey,
} from '@genshin-optimizer/zzz/consts'
import Edit from '@mui/icons-material/Edit'
import {
  Box,
  Button,
  CardActionArea,
  CardContent,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import { type ReactNode, Suspense } from 'react'
import { CharacterName } from '../Character/CharacterTrans'
import { StatDisplay } from '../Character/StatDisplay'
import { ZCard } from './ZCard'

export function GearCard({
  kind,
  header,
  children,
  location,
  ownerControl,
  actions,
  onClick,
}: {
  kind: 'disc' | 'wengine'
  header: ReactNode
  children: ReactNode
  location: LocationKey
  ownerControl?: ReactNode
  actions: ReactNode
  onClick?: () => void
}) {
  const content = (
    <CardContent>
      <CardThemed bgt="light" sx={{ borderRadius: '12px' }}>
        <CardContent
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            paddingBottom: kind === 'wengine' ? '0 !important' : undefined,
          }}
        >
          {header}
        </CardContent>
      </CardThemed>
      <Stack spacing={1} sx={{ pt: 1 }}>
        {children}
      </Stack>
    </CardContent>
  )
  return (
    <Suspense
      fallback={
        <Skeleton
          variant="rectangular"
          sx={{ width: '100%', height: '100%', minHeight: 350 }}
        />
      }
    >
      <ZCard
        bgt="dark"
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
        }}
      >
        {onClick ? (
          <CardActionArea onClick={onClick}>{content}</CardActionArea>
        ) : (
          <Box
            sx={
              kind === 'disc'
                ? { flexGrow: 1, display: 'flex', flexDirection: 'column' }
                : undefined
            }
          >
            {content}
          </Box>
        )}
        <Box sx={{ flexGrow: 1 }} />
        <Box
          sx={{
            p: 1,
            display: 'flex',
            gap: 1,
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Box sx={{ flexGrow: 1 }}>
            {ownerControl ??
              (location && <CharacterName characterKey={location} />)}
          </Box>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              alignItems: 'stretch',
              height: '100%',
              '& .MuiButton-root': { minWidth: 0, height: '100%' },
            }}
          >
            {actions}
          </Box>
        </Box>
      </ZCard>
    </Suspense>
  )
}

export function GearEditButton({
  label,
  onEdit,
}: {
  label: string
  onEdit: () => void
}) {
  return (
    <BootstrapTooltip title={label} placement="top">
      <Button color="info" size="small" onClick={onEdit}>
        <Edit />
      </Button>
    </BootstrapTooltip>
  )
}

export function GearMainStat({
  statKey,
  value,
  rarity,
}: {
  statKey: StatKey
  value: string
  rarity?: Raritykey
}) {
  return (
    <Box
      sx={
        rarity
          ? {
              display: 'flex',
              gap: 1,
              alignItems: 'center',
              width: '100%',
              color: `${rarityColor[rarity]}.main`,
            }
          : {
              display: 'flex',
              alignItems: 'center',
              flexGrow: 1,
              fontWeight: 'bold',
            }
      }
    >
      <Typography
        variant="subtitle1"
        noWrap
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexGrow: 1,
          fontWeight: 'bold',
        }}
      >
        <StatDisplay statKey={statKey} />
      </Typography>
      <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
        {value}
      </Typography>
    </Box>
  )
}
