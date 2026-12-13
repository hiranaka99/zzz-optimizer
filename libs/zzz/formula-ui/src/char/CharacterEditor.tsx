import { CardThemed } from '@genshin-optimizer/common/ui'
import { allSkillKeys, type CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  CharacterContext,
  useCharacter,
  useCharacterContext,
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import { getCharStat } from '@genshin-optimizer/zzz/stats'
import {
  CharacterCard,
  CharacterCompactMindscapeSelector,
  CharacterEditorDialog,
  CoreDropdown,
  EquippedGrid,
  LevelSelect,
  PotentialSelect,
  SkillDropdown,
  statHighlightScope,
} from '@genshin-optimizer/zzz/ui'
import { Box, Button, CardContent, Typography } from '@mui/material'
import type { TypographyVariant as Variant } from '@mui/material/styles'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { CharStatsDisplay } from './CharStatsDisplay'
import { DeleteCharacterButton } from './DeleteCharacterButton'

export function CharacterEditor({
  characterKey,
  onClose,
}: {
  characterKey?: CharacterKey
  onClose: () => void
}) {
  return characterKey ? (
    <CharacterEditorDialog characterKey={characterKey} onClose={onClose}>
      <CharacterEditorContent
        key={characterKey}
        characterKey={characterKey}
        onClose={onClose}
      />
    </CharacterEditorDialog>
  ) : null
}

type CharacterDisplayCardProps = {
  characterKey: CharacterKey
  onClose?: () => void
}
export function CharacterEditorContent({
  characterKey,
  onClose,
}: CharacterDisplayCardProps) {
  const character = useCharacter(characterKey)
  const locked = useInventoryLocked()
  if (!character) return null

  return (
    <CardContent
      {...statHighlightScope}
      sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
    >
      <CharacterContext.Provider value={character}>
        {/* Reset open menus and portaled edit dialogs when the link changes. */}
        <Content key={String(locked)} onClose={onClose} />
      </CharacterContext.Provider>
    </CardContent>
  )
}

const charCardConfig = {
  cardWidth: '100%',
  charImgWidth: '100%',
  iconsSize: 1.5,
  isEditing: true,
  charNameWidth: '100%',
  charNameVariant: 'h6' as Variant,
  scrollingBgSize: '220px',
}

export function Content({ onClose }: { onClose?: () => void }) {
  const { t } = useTranslation(['page_characters', 'page_settings'])
  const locked = useInventoryLocked()
  const { database } = useDatabaseContext()
  const character = useCharacterContext()!
  const { key: characterKey, equippedDiscs, equippedWengine } = character
  const hasPotential = useMemo(() => {
    return getCharStat(characterKey).potentialParams.length > 0
  }, [characterKey])

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <Typography variant="body2" sx={{ flex: '1 1 16rem' }}>
          {locked
            ? t('page_settings:liveImport.lockedInventory')
            : t('characterEditor.localSave')}
        </Typography>
        <DeleteCharacterButton characterKey={characterKey} disabled={locked} />
        {onClose && (
          <Button
            onClick={onClose}
            sx={{ minHeight: 44, ml: { xs: 'auto', sm: 1 }, px: 3 }}
          >
            {t('characterEditor.done')}
          </Button>
        )}
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: 1,
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            md: 'minmax(0, 1fr) minmax(0, 2fr)',
          },
          gridTemplateRows: { md: 'auto 1fr' },
          alignItems: 'start',
        }}
      >
        <Box
          component="fieldset"
          disabled={locked}
          sx={{
            display: 'contents',
            '&:disabled button:disabled': { opacity: 0.5 },
          }}
        >
          <CardThemed
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              pb: 1,
            }}
          >
            <CharacterCard
              characterKey={characterKey}
              charCardConfig={charCardConfig}
            />
            <Box sx={{ px: 1 }}>
              <LevelSelect
                focusMenu
                level={character.level}
                milestone={character.promotion}
                setBoth={({ level, milestone }) =>
                  database.chars.set(characterKey, {
                    level,
                    promotion: milestone,
                  })
                }
              />
            </Box>
            <Box sx={{ px: 1 }}>
              {hasPotential && (
                <PotentialSelect
                  potential={character.potential}
                  setPotential={(potential) =>
                    database.chars.set(characterKey, {
                      potential,
                    })
                  }
                />
              )}
            </Box>
            <CharacterCompactMindscapeSelector
              characterKey={characterKey}
              mindscape={character.mindscape}
              setMindscape={(mindscape) =>
                database.chars.set(characterKey, {
                  mindscape,
                })
              }
            />
          </CardThemed>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              gridColumn: { md: 2 },
              gridRow: { md: '1 / span 2' },
            }}
          >
            <Box
              role="group"
              aria-label={t('characterEditor.skills')}
              sx={{
                display: 'grid',
                gap: 1,
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(min(100%, 13.5rem), 1fr))',
              }}
            >
              {allSkillKeys.map((sk) => (
                <SkillDropdown key={sk} skillKey={sk} />
              ))}
              <CoreDropdown />
            </Box>
            <EquippedGrid
              setWengine={(id) => {
                if (!id) {
                  equippedWengine &&
                    database.wengines.set(equippedWengine, { location: '' })
                } else {
                  database.wengines.set(id, {
                    location: characterKey,
                  })
                }
              }}
              setDisc={(slotKey, id) => {
                if (!id)
                  equippedDiscs[slotKey] &&
                    database.discs.set(equippedDiscs[slotKey], {
                      location: '',
                    })
                else
                  database.discs.set(id, {
                    location: characterKey,
                  })
              }}
            />
          </Box>
        </Box>
        <CharStatsDisplay />
      </Box>
    </Box>
  )
}
