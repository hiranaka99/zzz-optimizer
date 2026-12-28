import { ImgIcon } from '@genshin-optimizer/common/ui'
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
import { keyframes } from '@mui/material/styles'
import { Box } from '@mui/system'
import { memo, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { ZCard } from '../Components'
import { CoreTooltip, SkillTooltip } from '../GameTooltip'
import { OptimizeLink } from './OptimizeLink'

export const CharacterCard = memo(function CharacterCard({
  characterKey,
  imagePriority,
  onEdit,
}: {
  characterKey: CharacterKey
  onEdit?: (characterKey: CharacterKey) => void
  imagePriority?: 'high' | 'auto'
}) {
  const { t } = useTranslation(['page_characters', 'charNames_gen'])
  const name = t(`charNames_gen:${characterKey}`)
  const descriptionId = useId()
  const characterStat = getCharacterMeta(characterKey)
  const keepGear = useKeepGear(characterKey)
  const content = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        width: '100%',
        '@media (hover: hover) and (prefers-reduced-motion: no-preference)': {
          '&:hover .agent-marquee': { animationPlayState: 'running' },
        },
      }}
    >
      <CharImage
        name={name}
        imagePriority={imagePriority}
        characterStat={characterStat}
        isEditing={!onEdit}
      />
      {keepGear && onEdit && (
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
        descriptionId={onEdit ? descriptionId : undefined}
        name={name}
        characterKey={characterKey}
        characterStat={characterStat}
        variant={onEdit ? 'roster' : 'editor'}
        keepGear={keepGear}
      />
    </Box>
  )
  if (!onEdit) return <ZCard sx={{ position: 'relative' }}>{content}</ZCard>
  return (
    <ZCard sx={{ position: 'relative' }}>
      <CardActionArea
        aria-label={t('characterCard.edit', { name })}
        aria-describedby={descriptionId}
        onClick={() => onEdit(characterKey)}
        sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}
      >
        {content}
      </CardActionArea>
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
    </ZCard>
  )
})

/**
 * Character card without the splash art: avatar plus the same icon row as
 * the full card (rarity, name, element, specialty, mindscape, level, skills).
 */
export const CompactCharacterCard = memo(function CompactCharacterCard({
  characterKey,
  onClick,
}: {
  characterKey: CharacterKey
  onClick: () => void
}) {
  const { t } = useTranslation('charNames_gen')
  const characterStat = getCharacterMeta(characterKey)
  return (
    <ZCard>
      <CardActionArea onClick={onClick}>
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
            variant="compact"
          />
        </Box>
      </CardActionArea>
    </ZCard>
  )
})

function CharImage({
  name,
  imagePriority,
  characterStat,
  isEditing,
}: {
  name: string
  characterStat: CharacterMeta
  imagePriority?: 'high' | 'auto'
  isEditing: boolean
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
        <ScrollingBackgroundText name={name} isEditing={isEditing} />
        <ScrollingBackgroundText name={name} isEditing={isEditing} />
      </Box>
      <Box
        src={`${CHARACTER_IMAGE_URL_BASE}${id}.png`}
        alt=""
        component="img"
        loading={imagePriority ? 'eager' : 'lazy'}
        fetchPriority={imagePriority}
        decoding="async"
        sx={{
          width: '100%',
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
  variant,
  keepGear,
}: {
  descriptionId?: string
  name: string
  characterKey: CharacterKey
  characterStat: CharacterMeta
  variant: 'roster' | 'editor' | 'compact'
  keepGear?: boolean
}) {
  const { t } = useTranslation('page_characters')
  const { attribute, rarity, specialty } = characterStat
  const character = useCharacter(characterKey)
  const iconsSize = variant === 'roster' ? 1.7 : 1.5
  const isEditing = variant === 'editor'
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
            gridTemplateColumns: isEditing
              ? 'auto minmax(0, max-content) auto auto'
              : 'auto minmax(0, max-content) auto auto auto',
            justifyContent: 'start',
            alignItems: 'center',
          }}
        >
          <ImgIcon size={iconsSize} src={rarityDefIcon(rarity)} />
          <Typography
            title={name}
            variant="h6"
            component="span"
            sx={{
              fontWeight: '900',
              maxWidth: variant === 'roster' ? '191px' : '100%',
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
                fontSize: `${iconsSize}em`,
              },
            }}
          />
          <ImgIcon size={iconsSize} src={specialtyDefIcon(specialty)} />
          {!isEditing && (
            <Typography
              variant="h5"
              component="span"
              color="primary"
              sx={{
                fontWeight: '900',
              }}
            >
              {t('mindscape', { level: character?.mindscape ?? 0 })}
            </Typography>
          )}
        </Box>
        {!isEditing && (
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
  name,
  isEditing,
}: {
  name: string
  isEditing: boolean
}) {
  return (
    <Box
      component="span"
      className="agent-marquee"
      aria-hidden="true"
      sx={{
        color: '#000',
        marginTop: '20px',
        fontStyle: 'italic',
        fontSize: isEditing ? '220px' : '200px',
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
      {name}
    </Box>
  )
}
