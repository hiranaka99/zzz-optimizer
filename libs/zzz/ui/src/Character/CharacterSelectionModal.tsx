import { ImgIcon, SortByButton, SqBadge } from '@genshin-optimizer/common/ui'
import { characterSelections } from '@genshin-optimizer/zzz/assets/characters'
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
import { useCharacter } from '@genshin-optimizer/zzz/db-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { ElementIcon } from '@genshin-optimizer/zzz/svgicons/element'
import Block from '@mui/icons-material/Block'
import {
  Box,
  CardContent,
  Divider,
  FormControl,
  InputLabel,
  OutlinedInput,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import {
  memo,
  Suspense,
  useCallback,
  useDeferredValue,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  ActiveFilterChips,
  ClearAllButton,
  CommandBarCount,
} from '../Components/CommandBar'
import {
  CharacterFilters,
  CharSpecialtyToggle,
  characterSortSx,
  ElementToggle,
} from '../toggles'
import { CharacterDialog } from './CharacterDialog'
import { useCharacterFilterChips, useCharacterQuery } from './CharacterFilters'
import { CharacterLoading } from './CharacterLoading'
import { type CharacterSortKey, characterSortMap } from './CharacterSort'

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
  const choose = useCallback(
    (key: CharacterKey | null) => {
      onHide()
      onSelect(key)
    },
    [onHide, onSelect]
  )
  const searchId = useId()
  const [searchTerm, setSearchTerm] = useState('')
  const [preferences, setPreferences] = useState<PickerPreferences>(() => ({
    ...allPickerFilters(),
    sortType: 'level',
    ascending: false,
  }))
  const deferredState = useDeferredValue(preferences)
  const eligible = useMemo(
    () =>
      characterFilter
        ? allCharacterKeys.filter(characterFilter)
        : allCharacterKeys,
    [characterFilter]
  )
  const { matches, charSpecialtyTotals, attributeTotals } = useCharacterQuery(
    eligible,
    deferredState,
    searchTerm,
    newFirst
  )

  const { t } = useTranslation('page_characters')
  const theme = useTheme()
  const compact = useMediaQuery(theme.breakpoints.down('md'))
  const compactSort = useMediaQuery(theme.breakpoints.down('lg'))
  const { specialtyType, attribute, sortType, ascending } = preferences
  const searchInput = useRef<HTMLInputElement>(null)
  function updatePreferences(changes: Partial<PickerPreferences>) {
    setPreferences((prev) => ({ ...prev, ...changes }))
  }
  const { chips, activeCount } = useCharacterFilterChips(
    preferences,
    searchTerm,
    updatePreferences,
    () => setSearchTerm(''),
    searchInput
  )
  const resultCount = (
    <CommandBarCount
      count={matches.length}
      total={eligible.length}
      label={t('catalog.agents', { count: eligible.length })}
      compact={compact}
    />
  )
  const noMatches = !matches.length && !!chips.length
  function resetFilters() {
    updatePreferences(allPickerFilters())
  }
  function clearAll() {
    resetFilters()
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
          <FormControl
            size="small"
            sx={{ flex: { xs: '1 1 100%', sm: '1 1 200px' } }}
          >
            <InputLabel htmlFor={searchId}>{t('characterName')}</InputLabel>
            <OutlinedInput
              id={searchId}
              autoFocus
              inputRef={searchInput}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              label={t('characterName')}
              sx={{ minHeight: { xs: 44, md: 40 } }}
            />
          </FormControl>
          <CharacterFilters
            count={resultCount}
            activeCount={activeCount}
            onReset={resetFilters}
          >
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
          {resultCount}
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
            <ClearAllButton onClick={clearAll} />
          </Stack>
        )}
        <CharacterResults
          matches={matches}
          showNone={showNone}
          choose={choose}
        />
      </CardContent>
    </>
  )
}

const CharacterResults = memo(function CharacterResults({
  matches,
  showNone,
  choose,
}: {
  matches: CharacterKey[]
  showNone: boolean
  choose: (key: CharacterKey | null) => void
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          sm: 'repeat(2, minmax(0, 1fr))',
          lg: 'repeat(3, minmax(0, 1fr))',
        },
        '& > button': {
          position: 'relative',
          minHeight: 126,
          display: 'flex',
          alignItems: 'center',
          gap: 0.5,
          p: 0,
          pl: '3px',
          cursor: 'pointer',
          textAlign: 'left',
          color: 'inherit',
          bgcolor: 'contentLight.main',
          overflow: 'hidden',
          borderRadius: 1,
          border: 3,
          borderColor: 'contentZzz.main',
          '&:hover': { filter: 'brightness(1.12)' },
          '&:focus-visible': {
            outline: '2px solid currentColor',
            outlineOffset: 2,
          },
          '&::before': {
            content: '""',
            position: 'absolute',
            inset: 0,
            opacity: 0.7,
            background: 'var(--agent-color)',
          },
        },
        '& .portrait': {
          display: 'flex',
          zIndex: 1,
          flex: '0 0 min(35%, 123px)',
          minWidth: 0,
        },
        '& .agent-info': {
          display: 'flex',
          flexDirection: 'column',
          zIndex: 1,
          justifyContent: 'space-evenly',
          bgcolor: 'contentNormal.main',
          py: 0.5,
          px: 1,
          flex: 1,
          minWidth: 0,
          alignSelf: 'stretch',
          typography: 'body2',
          '& > span': {
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            flexWrap: 'wrap',
          },
          '& h6': {
            typography: 'h6',
            m: 0,
            fontWeight: 900,
            lineHeight: 1.15,
            overflowWrap: 'anywhere',
            fontStyle: 'italic',
          },
        },
      }}
    >
      {showNone && <SelectionCard characterKey={undefined} choose={choose} />}
      {matches.map((key) => (
        <SelectionCard key={key} characterKey={key} choose={choose} />
      ))}
    </Box>
  )
})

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

const SelectionCard = memo(function SelectionCard({
  characterKey,
  choose,
}: {
  characterKey: CharacterKey | undefined
  choose: (key: CharacterKey | null) => void
}) {
  const { t } = useTranslation(['page_characters', 'charNames_gen'])
  const theme = useTheme()
  const character = useCharacter(characterKey)
  const meta = characterKey && getCharacterMeta(characterKey)
  const color = !meta
    ? theme.palette.contentZzz.main
    : meta.attribute === 'electric'
      ? theme.palette.electric.light
      : theme.palette[meta.attribute].main

  return (
    <button
      type="button"
      onClick={() => choose(characterKey ?? null)}
      style={{ '--agent-color': color } as React.CSSProperties}
    >
      <span className="portrait">
        {characterKey ? (
          <img
            loading="lazy"
            decoding="async"
            alt=""
            style={{ width: '100%', aspectRatio: '256 / 250' }}
            src={characterSelections[characterKey]}
          />
        ) : (
          <Block sx={{ fontSize: '100px', maxWidth: '100%' }} />
        )}
      </span>
      <span className="agent-info">
        {characterKey && meta ? (
          <>
            <h6>{t(`charNames_gen:${characterKey}`)}</h6>
            <span>
              <ImgIcon size={2} src={factionDefIcon(meta.faction)} />
              <ElementIcon
                ele={meta.attribute}
                iconProps={{ style: { fontSize: '1.5em' } }}
              />
              <ImgIcon size={1.5} src={specialtyDefIcon(meta.specialty)} />
              {character && (
                <SqBadge color="contentZzz">{t('catalog.owned')}</SqBadge>
              )}
            </span>
            <span>
              <ImgIcon size={1.5} src={rarityDefIcon(meta.rarity)} />
              {character ? (
                <span
                  style={{ textShadow: '0 0 5px gray', whiteSpace: 'nowrap' }}
                >
                  {t('charLevel', { level: character.level })}/
                  {milestoneMaxLevel[character.promotion]} M
                  {character.mindscape}
                </span>
              ) : (
                <SqBadge color="contentZzz">{t('characterEditor.new')}</SqBadge>
              )}
            </span>
          </>
        ) : (
          <h6>{t('characterEditor.none')}</h6>
        )}
      </span>
    </button>
  )
})
