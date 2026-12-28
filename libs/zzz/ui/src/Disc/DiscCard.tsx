import { ColorText } from '@genshin-optimizer/common/ui'
import { statValueString } from '@genshin-optimizer/common/util'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscRarityKey } from '@genshin-optimizer/zzz/consts'
import {
  getDiscMainStatVal,
  getDiscSubStatBaseVal,
  rarityColor,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import type { IDisc, ISubstat } from '@genshin-optimizer/zzz/schema'
import { Box, Typography } from '@mui/material'
import type { Theme } from '@mui/system'
import { type JSX, memo } from 'react'
import { useTranslation } from 'react-i18next'
import { StatDisplay } from '../Character/StatDisplay'
import { GearCard, GearEditButton, GearMainStat } from '../Components/GearCard'
import { DiscSetTooltip } from '../GameTooltip'
import { DiscSetName } from './DiscTrans'

export const DiscCardObj = memo(function DiscCardObj({
  disc,
  onClick,
  onEdit,
  extraButtons,
}: {
  onEdit?: () => void
  extraButtons?: JSX.Element
} & (
  | { disc: IDisc; onClick?: undefined }
  | { disc: ICachedDisc; onClick: (id: string) => void }
)) {
  const { slotKey, setKey, rarity, level, mainStatKey, substats, location } =
    disc

  return (
    <GearCard
      kind="disc"
      location={location}
      onClick={onClick && (() => onClick(disc.id))}
      header={
        <>
          <DiscSetTooltip setKey={setKey} sx={{ maxWidth: '100%' }}>
            <Typography
              noWrap
              variant="subtitle1"
              align="center"
              sx={{
                fontWeight: 'bold',
                maxWidth: '100%',
              }}
            >
              [{slotKey}] <DiscSetName setKey={setKey} />
            </Typography>
          </DiscSetTooltip>
          <DiscSetTooltip setKey={setKey}>
            <Box
              sx={(theme: Theme) => ({
                border: `4px solid ${theme.palette[rarityColor[rarity]].main}`,
                borderRadius: '50%',
              })}
            >
              <Box
                sx={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  borderRadius: '50%',
                  border: '2px solid black',
                }}
              >
                <Box
                  component="img"
                  loading="lazy"
                  decoding="async"
                  alt="Disc Piece Image"
                  src={discDefIcon(setKey)}
                  sx={{
                    width: '150px',
                    float: 'right',
                    height: '150px',
                  }}
                />
                <Box sx={{ height: 0, position: 'absolute', bottom: 30 }}>
                  <Typography
                    sx={{
                      backgroundColor: 'rgba(0,0,0,0.85)',
                      py: '3px',
                      px: '30px',
                      borderRadius: '20px',
                      fontWeight: 'bold',
                    }}
                    variant="h6"
                  >
                    {level}
                  </Typography>
                </Box>
              </Box>
            </Box>
          </DiscSetTooltip>
        </>
      }
      actions={
        <>
          {onEdit && <EditDiscButton onEdit={onEdit} />}
          {extraButtons}
        </>
      }
    >
      <GearMainStat
        rarity={rarity}
        statKey={mainStatKey}
        value={statValueString(
          getDiscMainStatVal(rarity, mainStatKey, level),
          mainStatKey
        )}
      />
      {substats.map(
        (substat) =>
          substat.key && (
            <SubstatDisplay
              key={substat.key}
              substat={substat}
              rarity={rarity}
            />
          )
      )}
    </GearCard>
  )
})

function EditDiscButton({ onEdit }: { onEdit: () => void }) {
  const { t } = useTranslation('disc')
  return <GearEditButton label={t('edit')} onEdit={onEdit} />
}

function SubstatDisplay({
  substat,
  rarity,
}: {
  substat: ISubstat
  rarity: DiscRarityKey
}) {
  const { key, upgrades } = substat
  if (!upgrades || !key) return null
  const displayValue = statValueString(
    getDiscSubStatBaseVal(key, rarity) * upgrades,
    key
  )
  return (
    <Typography
      variant="subtitle2"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontWeight: 'bold',
        gap: 1,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <StatDisplay statKey={key} />
        {upgrades > 1 && <ColorText color="warning">+{upgrades - 1}</ColorText>}
      </Box>
      <span>{displayValue}</span>
    </Typography>
  )
}
