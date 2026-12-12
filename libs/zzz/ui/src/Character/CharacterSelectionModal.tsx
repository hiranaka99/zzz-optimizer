import {
  CardThemed,
  ImgIcon,
  SortByButton,
  SqBadge,
} from '@genshin-optimizer/common/ui'
import { filterFunction, sortFunction } from '@genshin-optimizer/common/util'
import { characterAsset } from '@genshin-optimizer/zzz/assets/characters'
import {
  factionDefIcon,
  rarityDefIcon,
  specialtyDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import type {
  AttributeKey,
  CharacterKey,
  SpecialtyKey,
} from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  allCharacterKeys,
  allSpecialtyKeys,
  milestoneMaxLevel,
} from '@genshin-optimizer/zzz/consts'
import { useCharacter, useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { getCharStat } from '@genshin-optimizer/zzz/stats'
import { ElementIcon } from '@genshin-optimizer/zzz/svgicons'
import Block from '@mui/icons-material/Block'
import {
  Box,
  Button,
  CardActionArea,
  CardContent,
  Divider,
  Grid,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { Suspense, useDeferredValue, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActiveFilterChips, CommandBarCount } from '../Components/CommandBar'
import {
  CharacterFilters,
  CharSpecialtyToggle,
  characterSortSx,
  ElementToggle,
} from '../toggles'
import { CharacterDialog } from './CharacterDialog'
import { filterCharacters, useCharacterFilterChips } from './CharacterFilters'
import { CharacterLoading } from './CharacterLoading'
import {
  type CharacterSortKey,
  characterFilterConfigs,
  characterSortConfigs,
  characterSortMap,
} from './CharacterSort'
import { useCharacterNames } from './CharacterTrans'

type CharacterSingleSelectionModalProps = {
  title?: string
  show: boolean
  onHide: () => void
  onSelect: (cKey: CharacterKey | null) => void
  newFirst?: boolean
  showNone?: boolean
  characterFilter?: (ck: CharacterKey) => boolean
}

export function CharacterSingleSelectionModal(
  props: CharacterSingleSelectionModalProps
) {
  return props.show ? (
    <CharacterDialog title={props.title} onClose={props.onHide}>
      <Suspense fallback={<CharacterLoading />}>
        <CharacterSingleSelectionModalBody {...props} />
      </Suspense>
    </CharacterDialog>
  ) : null
}

function CharacterSingleSelectionModalBody({
  onHide,
  onSelect,
  newFirst = false,
  showNone = false,
  characterFilter,
}: CharacterSingleSelectionModalProps) {
  const { database } = useDatabaseContext()
  const [searchTerm, setSearchTerm] = useState('')
  const [preferences, setPreferences] = useState<PickerPreferences>(() => ({
    ...allPickerFilters(),
    sortType: 'level',
    ascending: false,
  }))
  const deferredSearchTerm = useDeferredValue(searchTerm)
  const deferredState = useDeferredValue(preferences)
  const { names, nameOrder } = useCharacterNames()
  const eligible = useMemo(
    () =>
      characterFilter
        ? allCharacterKeys.filter(characterFilter)
        : allCharacterKeys,
    [characterFilter]
  )
  const { matches, charSpecialtyTotals, attributeTotals } = useMemo(() => {
    const { sortType, ascending } = deferredState
    const sortByKeys = [
      ...(newFirst ? ['new'] : []),
      ...(characterSortMap[sortType] ?? []),
    ] as CharacterSortKey[]
    const results = filterCharacters(
      eligible,
      deferredState,
      filterFunction(
        { name: deferredSearchTerm },
        characterFilterConfigs(database, names)
      )
    )
    results.matches.sort(
      sortFunction(
        sortByKeys,
        ascending,
        characterSortConfigs(database, nameOrder),
        ['new']
      )
    )
    return results
  }, [
    deferredState,
    newFirst,
    deferredSearchTerm,
    database,
    eligible,
    names,
    nameOrder,
  ])

  const { t } = useTranslation(['page_characters', 'ui'])
  const theme = useTheme()
  const compact = useMediaQuery(theme.breakpoints.down('md'))
  const compactSort = useMediaQuery(theme.breakpoints.down('lg'))
  const { specialtyType, attribute, sortType, ascending } = preferences
  const searchInput = useRef<HTMLInputElement>(null)
  function updatePreferences(changes: Partial<PickerPreferences>) {
    setPreferences((prev) => ({ ...prev, ...changes }))
  }
  const chips = useCharacterFilterChips(
    preferences,
    searchTerm,
    updatePreferences,
    () => setSearchTerm(''),
    searchInput
  )
  const noMatches = !matches.length && !!chips.length
  function clearAll() {
    updatePreferences(allPickerFilters())
    setSearchTerm('')
    searchInput.current?.focus()
  }

  return (
    <>
      <CardContent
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
            gap: 1,
            alignItems: 'center',
          }}
        >
          <TextField
            autoFocus
            inputRef={searchInput}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            label={t('characterName')}
            size="small"
            sx={{
              flex: { xs: '1 1 100%', sm: '1 1 200px' },
              '& .MuiInputBase-root': { minHeight: { xs: 44, md: 40 } },
            }}
          />
          <CharacterFilters>
            <CharSpecialtyToggle
              onChange={(specialtyType) => updatePreferences({ specialtyType })}
              value={specialtyType}
              totals={charSpecialtyTotals}
            />
            <ElementToggle
              onChange={(attribute) => updatePreferences({ attribute })}
              value={attribute}
              totals={attributeTotals}
            />
          </CharacterFilters>
          <CommandBarCount
            count={matches.length}
            total={eligible.length}
            label={t('catalog.agents', { count: eligible.length })}
            compact={compact}
          />
          <SortByButton
            focusMenu
            size="small"
            compact={compactSort}
            sx={characterSortSx}
            sortKeys={sortKeys}
            value={sortType}
            onChange={(sortType) => updatePreferences({ sortType })}
            ascending={ascending}
            onChangeAsc={(ascending) => updatePreferences({ ascending })}
          />
        </Box>
        {!!chips.length && (
          <Box
            sx={{
              maxHeight: { xs: 'min(6rem, 18dvh)', sm: 'none' },
              overflowY: 'auto',
            }}
          >
            <ActiveFilterChips
              chips={chips}
              onClearAll={noMatches ? undefined : clearAll}
            />
          </Box>
        )}
      </CardContent>
      <Divider />
      <CardContent sx={{ flex: 1, minHeight: 160, overflow: 'auto' }}>
        {noMatches && (
          <Stack
            spacing={1.5}
            sx={{ py: 2, alignItems: 'center', textAlign: 'center' }}
          >
            <Typography component="h2" variant="h6">
              {t('roster.noMatches')}
            </Typography>
            <Button onClick={clearAll} sx={{ minHeight: 44 }}>
              {t('ui:clearAll')}
            </Button>
          </Stack>
        )}
        <Grid container spacing={0.5} columns={{ xs: 1, sm: 2, lg: 3 }}>
          {showNone && (
            <Grid size={1}>
              <CharacterCard
                characterKey={undefined}
                onClick={() => {
                  onHide()
                  onSelect(null)
                }}
              />
            </Grid>
          )}
          {matches.map((characterKey) => (
            <Grid key={characterKey} size={1}>
              <CharacterCard
                characterKey={characterKey}
                onClick={() => {
                  onHide()
                  onSelect(characterKey)
                }}
              />
            </Grid>
          ))}
        </Grid>
      </CardContent>
    </>
  )
}

function CharacterCard({
  characterKey,
  onClick,
}: {
  characterKey: CharacterKey | undefined
  onClick: () => void
}) {
  return (
    <CardThemed
      bgt="light"
      sx={(theme) => ({
        position: 'relative',
        flexGrow: 1,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '16px 16px 16px 16px',
        border: `3px solid ${theme.palette.contentZzz.main}`,
      })}
    >
      <SelectionCard characterKey={characterKey} onClick={onClick} />
    </CardThemed>
  )
}

function allPickerFilters() {
  return {
    specialtyType: [...allSpecialtyKeys],
    attribute: [...allAttributeKeys],
  }
}

type PickerPreferences = {
  specialtyType: SpecialtyKey[]
  attribute: AttributeKey[]
  sortType: CharacterSortKey
  ascending: boolean
}

const sortKeys = Object.keys(characterSortMap)

function SelectionCard({
  characterKey,
  onClick,
}: {
  characterKey: CharacterKey | undefined
  onClick: () => void
}) {
  const { t } = useTranslation(['page_characters', 'charNames_gen'])
  const theme = useTheme()
  const character = useCharacter(characterKey)
  const { rarity, attribute, faction, specialty } = characterKey
    ? getCharStat(characterKey)
    : {}
  const { level = 1, promotion = 0, mindscape = 0 } = character ?? {}
  const selectorBackgroundColor = attribute
    ? attribute === 'electric'
      ? theme.palette[attribute].light
      : theme.palette[attribute].main
    : theme.palette.contentZzz.main

  return (
    <CardActionArea onClick={onClick}>
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          minHeight: 120,
          display: 'flex',
          paddingLeft: '3px',
          gap: 0.5,
          alignItems: 'center',
          '&::before': {
            content: '""',
            display: 'block',
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            opacity: 0.7,
            background: selectorBackgroundColor,
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            zIndex: 1,
            flex: '0 0 min(35%, 123px)',
            minWidth: 0,
          }}
        >
          {characterKey ? (
            <Box
              component="img"
              loading="lazy"
              decoding="async"
              alt=""
              sx={{ width: '100%', aspectRatio: '256 / 250' }}
              src={characterAsset(characterKey, 'select')}
            />
          ) : (
            <Block sx={{ fontSize: '100px', maxWidth: '100%' }} />
          )}
        </Box>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            zIndex: 1,
            justifyContent: 'space-evenly',
            background: theme.palette.contentNormal.main,
            py: 0.5,
            px: 1,
            flex: 1,
            minWidth: 0,
            alignSelf: 'stretch',
          }}
        >
          {characterKey ? (
            <>
              <Typography
                variant="h6"
                sx={{
                  fontWeight: '900',
                  lineHeight: 1.15,
                  overflowWrap: 'anywhere',
                  textTransform: 'uppercase',
                  fontStyle: 'italic',
                }}
              >
                {t(`charNames_gen:${characterKey}`)}
              </Typography>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                  flexWrap: 'wrap',
                }}
              >
                <ImgIcon
                  size={2}
                  src={factionDefIcon(faction ?? 'BelebogHeavyIndustries')}
                />
                <ElementIcon
                  ele={attribute ?? 'physical'}
                  iconProps={{ sx: { fontSize: '1.5em' } }}
                />
                <ImgIcon
                  size={1.5}
                  src={specialtyDefIcon(specialty ?? 'anomaly')}
                />
                {character && (
                  <Typography component="span" variant="body2">
                    <SqBadge color="contentZzz">{t('catalog.owned')}</SqBadge>
                  </Typography>
                )}
              </Box>

              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  flexWrap: 'wrap',
                }}
              >
                <ImgIcon size={1.5} src={rarityDefIcon(rarity ?? 'A')} />
                {!!character && (
                  <Box
                    sx={{ textShadow: '0 0 5px gray', display: 'flex', gap: 1 }}
                  >
                    <Box>
                      <Typography
                        variant="body2"
                        component="span"
                        sx={{
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {t('charLevel', { level: level })}
                      </Typography>
                      <Typography
                        variant="body2"
                        component="span"
                        sx={{
                          color: 'text.primary',
                        }}
                      >
                        /{milestoneMaxLevel[promotion]}
                      </Typography>
                    </Box>
                    <Typography variant="body2" component="span">
                      M{mindscape}
                    </Typography>
                  </Box>
                )}

                {!character && (
                  <Typography component="span" variant="body2">
                    <SqBadge color={'electric'}>
                      {t('characterEditor.new')}
                    </SqBadge>
                  </Typography>
                )}
              </Box>
            </>
          ) : (
            <Typography variant="h6">{t('characterEditor.none')}</Typography>
          )}
        </Box>
      </Box>
    </CardActionArea>
  )
}
