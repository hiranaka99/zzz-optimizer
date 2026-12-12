import { ConditionalWrapper, ImgIcon } from '@genshin-optimizer/common/ui'
import { characterAsset } from '@genshin-optimizer/zzz/assets/characters'
import {
  commonDefIcon,
  rarityDefIcon,
  specialtyDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import {
  allSkillKeys,
  type CharacterKey,
  milestoneMaxLevel,
} from '@genshin-optimizer/zzz/consts'
import { useCharacter } from '@genshin-optimizer/zzz/db-ui'
import type { CharacterDatum } from '@genshin-optimizer/zzz/stats'
import { getCharStat } from '@genshin-optimizer/zzz/stats'
import { ElementIcon } from '@genshin-optimizer/zzz/svgicons'
import { Badge, CardActionArea, Typography } from '@mui/material'
import type { TypographyVariant as Variant } from '@mui/material/styles'
import { Box } from '@mui/system'
import type { ReactNode } from 'react'
import { memo, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { ZCard } from '../Components'
import { CoreTooltip, SkillTooltip } from '../GameTooltip'
import { CharacterName } from './CharacterTrans'

export type CharCardConfigProps = {
  cardWidth: string
  charImgWidth: string
  iconsSize: number
  isEditing: boolean
  charNameWidth: string //166px //290
  charNameVariant: Variant
  scrollingBgSize: string
}

export const CharacterCard = memo(function CharacterCard({
  characterKey,
  onClick,
  charCardConfig,
}: {
  characterKey: CharacterKey
  onClick?: (characterKey: CharacterKey) => void
  charCardConfig?: CharCardConfigProps
}) {
  const characterStat = getCharStat(characterKey)
  const config: CharCardConfigProps = charCardConfig
    ? charCardConfig
    : {
        cardWidth: '100%',
        charImgWidth: '100%',
        iconsSize: 1.7,
        isEditing: false,
        charNameWidth: '191px',
        charNameVariant: 'h6' as Variant,
        scrollingBgSize: '200px',
      }
  const onClickHandler = useCallback(
    () => characterKey && onClick?.(characterKey),
    [characterKey, onClick]
  )
  const actionWrapperFunc = useCallback(
    (children: ReactNode) => (
      <CardActionArea
        onClick={onClickHandler}
        sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}
      >
        {children}
      </CardActionArea>
    ),
    [onClickHandler]
  )

  return (
    <ZCard>
      <ConditionalWrapper condition={!!onClick} wrapper={actionWrapperFunc}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            width: config.cardWidth,
            '@media (hover: hover) and (prefers-reduced-motion: no-preference)':
              {
                '&:hover .agent-marquee': { animationPlayState: 'running' },
              },
          }}
        >
          <CharImage
            characterKey={characterKey}
            characterStat={characterStat}
            charCardConfig={config}
          />
          <CharInformation
            characterKey={characterKey}
            characterStat={characterStat}
            charCardConfig={config}
          />
        </Box>
      </ConditionalWrapper>
    </ZCard>
  )
})

const compactCardConfig: CharCardConfigProps = {
  cardWidth: '100%',
  charImgWidth: '100%',
  iconsSize: 1.5,
  isEditing: false,
  charNameWidth: '100%',
  charNameVariant: 'h6',
  scrollingBgSize: '200px',
}

/**
 * Character card without the splash art: avatar plus the same icon row as
 * the full card (rarity, name, element, specialty, mindscape, level, skills).
 */
export function CompactCharacterCard({
  characterKey,
  onClick,
}: {
  characterKey: CharacterKey
  onClick?: (characterKey: CharacterKey) => void
}) {
  const characterStat = getCharStat(characterKey)
  const onClickHandler = useCallback(
    () => onClick?.(characterKey),
    [characterKey, onClick]
  )
  const actionWrapperFunc = useCallback(
    (children: ReactNode) => (
      <CardActionArea onClick={onClickHandler}>{children}</CardActionArea>
    ),
    [onClickHandler]
  )
  return (
    <ZCard>
      <ConditionalWrapper condition={!!onClick} wrapper={actionWrapperFunc}>
        <Box sx={{ display: 'flex', alignItems: 'center', pl: 1 }}>
          <Box
            component="img"
            loading="lazy"
            decoding="async"
            alt=""
            src={characterAsset(characterKey, 'circle')}
            sx={(theme) => ({
              width: 64,
              height: 64,
              flexShrink: 0,
              borderRadius: '50%',
              border: `2px solid ${theme.palette[characterStat.attribute].main}`,
              bgcolor: 'contentLight.main',
            })}
          />
          <CharInformation
            characterKey={characterKey}
            characterStat={characterStat}
            charCardConfig={compactCardConfig}
          />
        </Box>
      </ConditionalWrapper>
    </ZCard>
  )
}

function CharImage({
  characterKey,
  characterStat,
  charCardConfig,
}: {
  characterKey: CharacterKey
  characterStat: CharacterDatum
  charCardConfig: CharCardConfigProps
}) {
  const { attribute, id } = characterStat
  const CHARACTER_IMAGE_URL_BASE =
    'https://act-webstatic.hoyoverse.com/game_record/zzzv2/role_vertical_painting/role_vertical_painting_'

  return (
    <Box
      sx={(theme) => ({
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        background: `${theme.palette[attribute].main}`,
        zIndex: 1,
        overflow: 'hidden',
      })}
    >
      <Box
        sx={{
          position: 'absolute',
          left: '0',
          right: '0',
          display: 'flex',
          transform: 'rotate(5deg) translateX(-50%)',
          zIndex: 2,
        }}
      >
        <ScrollingBackgroundText
          characterKey={characterKey}
          charCardConfig={charCardConfig}
        />
        <ScrollingBackgroundText
          characterKey={characterKey}
          charCardConfig={charCardConfig}
        />
      </Box>
      <Box
        src={`${CHARACTER_IMAGE_URL_BASE}${id}.png`}
        alt=""
        component="img"
        loading="lazy"
        decoding="async"
        sx={{
          width: charCardConfig.charImgWidth,
          aspectRatio: '684 / 356',
          height: 'auto',
          position: 'relative',
          zIndex: '2',
        }}
      />
    </Box>
  )
}
function CharInformation({
  characterKey,
  characterStat,
  charCardConfig,
}: {
  characterKey: CharacterKey
  characterStat: CharacterDatum
  charCardConfig: CharCardConfigProps
}) {
  const { t } = useTranslation('page_characters')
  const { attribute, rarity, specialty } = characterStat
  const character = useCharacter(characterKey)
  const { level = 0, promotion = 0 } = character ?? {}
  return (
    <Box
      sx={{
        width: '100%',
        height: '100%',
        padding: '8px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Box
          sx={{
            gap: 1,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <ImgIcon
            size={charCardConfig.iconsSize}
            src={rarityDefIcon(rarity)}
          />
          <Typography
            variant={charCardConfig.charNameVariant}
            component="span"
            sx={{
              fontWeight: '900',
              maxWidth: charCardConfig.charNameWidth,
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
            }}
          >
            <CharacterName characterKey={characterKey} />
          </Typography>
          <ElementIcon
            ele={attribute}
            iconProps={{
              sx: {
                fontSize: `${charCardConfig.iconsSize}em`,
              },
            }}
          />
          <ImgIcon
            size={charCardConfig.iconsSize}
            src={specialtyDefIcon(specialty)}
          />
          {!charCardConfig.isEditing ? (
            <Typography
              variant="h5"
              component="span"
              color="primary"
              sx={{
                fontWeight: '900',
              }}
            >
              {t('mindscape', { level: character ? character.mindscape : 0 })}
            </Typography>
          ) : (
            ''
          )}
        </Box>
        {!charCardConfig.isEditing ? (
          <Box
            sx={{ mt: '12px', display: 'flex', gap: '14px', flexWrap: 'wrap' }}
          >
            <Box
              sx={(theme) => ({
                border: `2px solid ${theme.palette['contentZzz'].main}`,
                borderRadius: '20px',
                display: 'flex',
              })}
            >
              <Typography
                sx={{
                  fontWeight: '900',
                  paddingLeft: '12px',
                  fontSize: '16px',
                }}
              >
                {t('charLevel', { level })}
              </Typography>
              <Typography
                color="primary"
                sx={{
                  fontWeight: '900',
                  paddingLeft: '4px',
                  pr: '10px',
                }}
              >
                / {milestoneMaxLevel[promotion]}
              </Typography>
            </Box>
            <Box
              sx={{
                gap: 1.5,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {allSkillKeys.map((item) => (
                <SkillTooltip
                  key={item}
                  characterKey={characterKey}
                  skillKey={item}
                  level={character?.[item]}
                  sx={{ display: 'flex' }}
                >
                  <Badge
                    anchorOrigin={{
                      vertical: 'bottom',
                      horizontal: 'left',
                    }}
                    badgeContent={`${character ? character[item] : 0}`}
                    color="primary"
                  >
                    <ImgIcon size={1.9} src={commonDefIcon(item)} />
                  </Badge>
                </SkillTooltip>
              ))}
              <CoreTooltip
                characterKey={characterKey}
                core={character?.core ?? 0}
                sx={{ display: 'flex' }}
              >
                <Badge
                  anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'left',
                  }}
                  badgeContent={`${character ? character['core'] : 0}`}
                  color="primary"
                >
                  <ImgIcon size={1.9} src={commonDefIcon('core')} />
                </Badge>
              </CoreTooltip>
            </Box>
          </Box>
        ) : (
          ''
        )}
      </Box>
    </Box>
  )
}

function ScrollingBackgroundText({
  characterKey,
  charCardConfig,
}: {
  characterKey: CharacterKey
  charCardConfig: CharCardConfigProps
}) {
  const { t } = useTranslation('charNames_gen')
  const scroll = {
    animation: 'scroll 16s infinite linear',
    animationPlayState: 'paused',
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
    '@keyframes scroll': {
      '0%': { transform: 'translateX(-100%)' },
      '100%': { transform: 'translateX(0)' },
    },
  } as React.CSSProperties

  return (
    <Box
      component="span"
      className="agent-marquee"
      aria-hidden="true"
      sx={{
        color: '#000',
        marginTop: '20px',
        fontStyle: 'italic',
        fontSize: charCardConfig.scrollingBgSize,
        lineHeight: '150px',
        whiteSpace: 'nowrap',
        textTransform: 'uppercase',
        display: 'flex',
        justifyContent: 'center',
        fontFamily: 'Impact',
        opacity: 0.1,
        ...scroll,
      }}
    >
      {t(`${characterKey}`)}
    </Box>
  )
}
