import { CardThemed, ColorText, ImgIcon } from '@genshin-optimizer/common/ui'
import { statValueString } from '@genshin-optimizer/common/util'
import { characterCircles } from '@genshin-optimizer/zzz/assets/characters'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscRarityKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import {
  getDiscMainStatVal,
  getDiscSubStatBaseVal,
  rarityColor,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import type { ISubstat } from '@genshin-optimizer/zzz/schema'
import { SlotIcon } from '@genshin-optimizer/zzz/svgicons/slot'
import BusinessCenterIcon from '@mui/icons-material/BusinessCenter'
import { Box, Typography } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import { NamedStatIcon, WideStatName } from '../Components'
import { compactStatSx } from '../context'
import { DiscSetTooltip } from '../GameTooltip'
import { COMPACT_CARD_HEIGHT_PX, CompactCard, EmptyCompactCard } from '../util'

export function CompactDiscCard({
  disc,
  slotKey,
  onClick,
}: {
  disc?: ICachedDisc
  slotKey: DiscSlotKey
  onClick?: () => void
}) {
  const { palette } = useTheme()
  const { t } = useTranslation('disc')

  if (!disc)
    return (
      <EmptyCompactCard
        placeholder={t('discSlot', { slotKey })}
        onClick={onClick}
      />
    )

  const { location } = disc
  const color = palette[rarityColor[disc.rarity]].main
  const background = palette.contentNormal.main
  const rim = { border: `4px solid ${color}`, borderRadius: '50%' }
  const ownerStyle = { ...rim, width: '40px', height: '40px' }

  return (
    <CompactCard onClick={onClick}>
      <Box
        sx={{
          display: 'flex',
          padding: 0.5,
          height: `${COMPACT_CARD_HEIGHT_PX}px`,
        }}
      >
        <CardThemed bgt="light" sx={{ borderRadius: '12px' }}>
          <Box
            sx={{
              padding: 0.5,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              height: '100%',
              position: 'relative',
            }}
          >
            <Box
              sx={{
                height: 0,
                position: 'absolute',
                top: '4px',
                right: '4px',
                zIndex: 1,
              }}
            >
              {location ? (
                <ImgIcon src={characterCircles[location]} style={ownerStyle} />
              ) : (
                <Box
                  sx={{
                    ...ownerStyle,
                    background,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingBottom: '1px',
                  }}
                >
                  <BusinessCenterIcon fontSize="small" />
                </Box>
              )}
            </Box>
            <DiscSetTooltip setKey={disc.setKey}>
              <Box sx={rim}>
                <Box
                  sx={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    borderRadius: '50%',
                    border: `4px solid ${background}`,
                  }}
                >
                  <Box
                    component="img"
                    loading="lazy"
                    decoding="async"
                    alt="Disc Piece Image"
                    src={discDefIcon(disc.setKey)}
                    style={{
                      width: '92px',
                      float: 'right',
                      height: '92px',
                    }}
                  />

                  <Box
                    sx={{
                      height: 0,
                      position: 'absolute',
                      bottom: '66px',
                    }}
                  >
                    <SlotIcon
                      slotKey={disc.slotKey}
                      iconProps={{
                        sx: {
                          border: `1px solid ${background}`,
                          background,
                          borderRadius: '20px',
                          fontSize: '2.5rem',
                          fill: color,
                        },
                      }}
                    />
                  </Box>
                  <Box sx={{ height: 0, position: 'absolute', bottom: 20 }}>
                    <Typography
                      sx={{
                        backgroundColor: background,
                        px: '20px',
                        borderRadius: '20px',
                        fontWeight: 'bold',
                        fontSize: '1rem',
                      }}
                      variant="h6"
                      component="span"
                    >
                      {disc.level}
                    </Typography>
                  </Box>
                </Box>
              </Box>
            </DiscSetTooltip>
            <CardThemed
              sx={{
                padding: '4px 8px',
                width: '100%',
              }}
            >
              <Typography
                data-stat={disc.mainStatKey}
                variant="subtitle1"
                component="span"
                noWrap
                sx={{
                  ...compactStatSx(disc.mainStatKey, 'main'),
                  width: '100%',
                  justifyContent: 'center',
                  overflow: 'visible',
                }}
              >
                <NamedStatIcon statKey={disc.mainStatKey} />
                <span>
                  {statValueString(
                    getDiscMainStatVal(
                      disc.rarity,
                      disc.mainStatKey,
                      disc.level
                    ),
                    disc.mainStatKey
                  )}
                </span>
              </Typography>
            </CardThemed>
          </Box>
        </CardThemed>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            pl: '10px',
            flexGrow: 1,
            minWidth: 0,
            py: 0.5,
            containerType: 'inline-size',
          }}
        >
          {disc.substats.map(
            (substat) =>
              substat.key && (
                <SubstatDisplay
                  key={substat.key}
                  substat={substat}
                  rarity={disc.rarity}
                />
              )
          )}
        </Box>
      </Box>
    </CompactCard>
  )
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
      data-stat={key}
      variant="subtitle1"
      component="div"
      sx={compactStatSx(key, 'substat')}
    >
      <NamedStatIcon statKey={key} />
      <Box sx={{ whiteSpace: 'nowrap' }}>
        {displayValue}
        {upgrades > 1 && (
          <ColorText color="warning"> +{upgrades - 1}</ColorText>
        )}
      </Box>
      <WideStatName statKey={key} />
    </Typography>
  )
}
