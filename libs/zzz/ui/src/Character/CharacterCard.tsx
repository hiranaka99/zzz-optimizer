import { ConditionalWrapper, ImgIcon } from '@genshin-optimizer/common/ui'
import { characterCircles } from '@genshin-optimizer/zzz/assets/characters'
import {
  commonDefIcon,
  rarityDefIcon,
  specialtyDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import {
  allSkillKeys,
  type CharacterKey,
  milestoneMaxLevel,
  type SkillKey,
} from '@genshin-optimizer/zzz/consts'
import { useCharacter, useKeepGear } from '@genshin-optimizer/zzz/db-ui'
import type { CharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { ElementIcon } from '@genshin-optimizer/zzz/svgicons/element'
import ShieldIcon from '@mui/icons-material/Shield'
import { Badge, CardActionArea, Chip, Typography } from '@mui/material'
import {
  keyframes,
  type TypographyVariant as Variant,
} from '@mui/material/styles'
import { Box } from '@mui/system'
import type { ReactNode } from 'react'
import { memo, useCallback, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { ZCard } from '../Components'
import { CoreTooltip, SkillTooltip } from '../GameTooltip'
import { OptimizeLink } from './OptimizeLink'

export type CharCardConfigProps = {
  cardWidth: string
  charImgWidth: string
  iconsSize: number
  isEditing: boolean
  charNameWidth: string //166px //290
  charNameVariant: Variant
  scrollingBgSize: string
}

const defaultCardConfig: CharCardConfigProps = {
  cardWidth: '100%',
  charImgWidth: '100%',
  iconsSize: 1.7,
  isEditing: false,
  charNameWidth: '191px',
  charNameVariant: 'h6',
  scrollingBgSize: '200px',
}

export const CharacterCard = memo(function CharacterCard({
  characterKey,
  imagePriority,
  onClick,
  optimizeLink = false,
  charCardConfig: config = defaultCardConfig,
}: {
  characterKey: CharacterKey
  onClick?: (characterKey: CharacterKey) => void
  optimizeLink?: boolean
  charCardConfig?: CharCardConfigProps
  imagePriority?: 'high' | 'auto'
}) {
  const { t } = useTranslation(['page_characters', 'charNames_gen'])
  const name = t(`charNames_gen:${characterKey}`)
  const descriptionId = useId()
  const characterStat = getCharacterMeta(characterKey)
  const keepGear = useKeepGear(characterKey)
  const onClickHandler = useCallback(
    () => characterKey && onClick?.(characterKey),
    [characterKey, onClick]
  )
  const actionWrapperFunc = useCallback(
    (children: ReactNode) => (
      <CardActionArea
        aria-label={t('characterCard.edit', { name })}
        aria-describedby={descriptionId}
        onClick={onClickHandler}
        sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}
      >
        {children}
      </CardActionArea>
    ),
    [descriptionId, name, onClickHandler, t]
  )

  return (
    <ZCard sx={{ position: 'relative' }}>
      <ConditionalWrapper condition={!!onClick} wrapper={actionWrapperFunc}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            width: config.cardWidth,
            '@media (hover: hover) and (prefers-reduced-motion: no-preference)':
              {
                '&:hover .agent-marquee': { animationPlayState: 'running' },
              },
          }}
        >
          <CharImage
            characterKey={characterKey}
            imagePriority={imagePriority}
            characterStat={characterStat}
            charCardConfig={config}
          />
          {keepGear && !config.isEditing && (
            <Chip
              icon={<ShieldIcon />}
              label={t('characterCard.protected')}
              size="small"
              sx={{
                position: 'absolute',
                top: 8,
                right: 8,
                zIndex: 3,
                bgcolor: 'contentLight.main',
              }}
            />
          )}
          <CharInformation
            descriptionId={onClick ? descriptionId : undefined}
            name={name}
            characterKey={characterKey}
            characterStat={characterStat}
            charCardConfig={config}
          />
        </Box>
      </ConditionalWrapper>
      {/* Over the art, next to the button that the rest of the card is. */}
      {optimizeLink && (
        <OptimizeLink
          characterKey={characterKey}
          sx={{
            position: 'absolute',
            top: 8,
            left: 8,
            zIndex: 3,
            minHeight: { xs: 44, md: 32 },
            bgcolor: 'contentLight.main',
            // Stay legible on the art, where the usual hover is see-through.
            '&:hover': { bgcolor: 'contentLight.light' },
          }}
        />
      )}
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
export const CompactCharacterCard = memo(function CompactCharacterCard({
  characterKey,
  onClick,
}: {
  characterKey: CharacterKey
  onClick?: (characterKey: CharacterKey) => void
}) {
  const { t } = useTranslation('charNames_gen')
  const characterStat = getCharacterMeta(characterKey)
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
            loading="eager"
            fetchPriority="high"
            decoding="async"
            alt=""
            src={characterCircles[characterKey]}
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
            name={t(characterKey)}
            characterKey={characterKey}
            characterStat={characterStat}
            charCardConfig={compactCardConfig}
          />
        </Box>
      </ConditionalWrapper>
    </ZCard>
  )
})

function CharImage({
  characterKey,
  imagePriority,
  characterStat,
  charCardConfig,
}: {
  characterKey: CharacterKey
  characterStat: CharacterMeta
  imagePriority?: 'high' | 'auto'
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
        loading={imagePriority ? 'eager' : 'lazy'}
        fetchPriority={imagePriority}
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
  descriptionId,
  name,
  characterKey,
  characterStat,
  charCardConfig,
}: {
  descriptionId?: string
  name: string
  characterKey: CharacterKey
  characterStat: CharacterMeta
  charCardConfig: CharCardConfigProps
}) {
  const { t } = useTranslation('page_characters')
  const { attribute, rarity, specialty } = characterStat
  const character = useCharacter(characterKey)
  const keepGear = useKeepGear(characterKey)
  const { level = 0, promotion = 0 } = character ?? {}
  return (
    <Box
      sx={{
        minWidth: 0,
        width: '100%',
        height: '100%',
        padding: '8px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      {descriptionId && character && (
        <span id={descriptionId} hidden>
          {t('characterCard.description', {
            ...character,
            cap: milestoneMaxLevel[promotion],
          })}
          {keepGear && ` ${t('characterCard.protectedDescription')}`}
        </span>
      )}
      <Box
        sx={{
          minWidth: 0,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Box
          sx={{
            gap: 1,
            display: 'grid',
            gridTemplateColumns: charCardConfig.isEditing
              ? 'auto minmax(0, max-content) auto auto'
              : 'auto minmax(0, max-content) auto auto auto',
            justifyContent: 'start',
            alignItems: 'center',
          }}
        >
          <ImgIcon
            size={charCardConfig.iconsSize}
            src={rarityDefIcon(rarity)}
          />
          <Typography
            title={name}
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
            {name}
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
            sx={{
              mt: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flexWrap: 'wrap',
            }}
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
                sx={{
                  color: 'neutral200.main',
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
                gap: 0.75,
                display: 'flex',
                flexWrap: 'wrap',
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
                  <SkillBadge skill={item} level={character?.[item] ?? 0} />
                </SkillTooltip>
              ))}
              <CoreTooltip
                characterKey={characterKey}
                core={character?.core ?? 0}
                sx={{ display: 'flex' }}
              >
                <SkillBadge skill="core" level={character?.core ?? 0} />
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

function SkillBadge({
  skill,
  level,
}: {
  skill: SkillKey | 'core'
  level: number
}) {
  return (
    <Badge
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      badgeContent={level}
      showZero
      color="primary"
      sx={{ pl: 0.5, pb: 1.5 }}
      slotProps={{ badge: { sx: { transform: 'none', px: 0.5 } } }}
    >
      <ImgIcon
        size={1.9}
        src={commonDefIcon(skill)}
        style={{ marginTop: 0, marginBottom: 0 }}
      />
    </Badge>
  )
}

const marquee = keyframes({
  from: { transform: 'translateX(-100%)' },
  to: { transform: 'translateX(0)' },
})

function ScrollingBackgroundText({
  characterKey,
  charCardConfig,
}: {
  characterKey: CharacterKey
  charCardConfig: CharCardConfigProps
}) {
  const { t } = useTranslation('charNames_gen')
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
        animation: `${marquee} 16s infinite linear`,
        animationPlayState: 'paused',
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }}
    >
      {t(`${characterKey}`)}
    </Box>
  )
}
