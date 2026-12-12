import {
  useDataEntryBase,
  useDataManagerKeys,
} from '@genshin-optimizer/common/database-ui'
import { useMediaQueryUp } from '@genshin-optimizer/common/react-util'
import { SortByButton, useInfScroll } from '@genshin-optimizer/common/ui'
import { filterFunction, sortFunction } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  allCharacterKeys,
  allCharacterRarityKeys,
  allSpecialtyKeys,
} from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import type { CharacterSortKey } from '@genshin-optimizer/zzz/ui/character'
import {
  CharacterCard,
  CharacterEditorDialog,
  CharacterSingleSelectionModal,
  characterFilterConfigs,
  characterSortConfigs,
  characterSortMap,
  filterCharacters,
  useCharacterFilterChips,
  useCharacterNames,
} from '@genshin-optimizer/zzz/ui/character'
import { CharacterLoading } from '@genshin-optimizer/zzz/ui/character-loading'
import {
  ActiveFilterChips,
  CommandBar,
  CommandBarCount,
  CommandBarSearch,
} from '@genshin-optimizer/zzz/ui/command-bar'
import {
  CharacterFilters,
  CharacterRarityToggle,
  CharSpecialtyToggle,
  characterSortSx,
  ElementToggle,
} from '@genshin-optimizer/zzz/ui/toggles'
import AddIcon from '@mui/icons-material/Add'
import {
  Alert,
  Box,
  Button,
  Skeleton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useMatch, useNavigate } from 'react-router-dom'

const RosterEditor = lazy(() =>
  import('@genshin-optimizer/zzz/formula-ui/roster-editor').then(
    ({ RosterEditor }) => ({ default: RosterEditor })
  )
)

const numToShowMap = { xs: 1, sm: 2, md: 2, lg: 3, xl: 12 }
const sortKeys = Object.keys(characterSortMap)

export default function PageCharacter() {
  const { t } = useTranslation(['page_characters', 'ui'])
  const theme = useTheme()
  const compact = useMediaQuery(theme.breakpoints.down('md'))
  const compactSort = useMediaQuery(theme.breakpoints.down('lg'))
  const { database } = useDatabaseContext()
  const navigate = useNavigate()
  const { state } = useLocation()
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const {
    params: { characterKey: characterKeyRaw },
  } = useMatch({ path: '/characters/:characterKey', end: false }) ?? {
    params: {},
  }
  const displayCharacter = useDataEntryBase(database.displayCharacter)
  const [searchTerm, setSearchTerm] = useState('')
  const deferredSearchTerm = useDeferredValue(searchTerm)
  const searchInput = useRef<HTMLInputElement>(null)
  const chips = useCharacterFilterChips(
    displayCharacter,
    searchTerm,
    (changes) => database.displayCharacter.set(changes),
    () => setSearchTerm(''),
    searchInput
  )

  const characterKey = useMemo(() => {
    if (!characterKeyRaw) return null
    if (!allCharacterKeys.includes(characterKeyRaw as CharacterKey)) {
      navigate('/characters')
      return null
    }
    return characterKeyRaw as CharacterKey
  }, [characterKeyRaw, navigate])
  const [newCharacter, setnewCharacter] = useState(false)
  // Only surface a creation once its editor has returned to the roster.
  const pendingAddition = useRef<CharacterKey | null>(null)
  const [lastAddition, setLastAddition] = useState<CharacterKey | null>(null)
  const closeEditor = () => navigate('/characters')
  const editorOpen = !!characterKey
  useEffect(() => {
    setLastAddition(null)
  }, [database, displayCharacter, searchTerm, newCharacter])
  const wasEditing = useRef(false)
  useEffect(() => {
    if (editorOpen) setLastAddition(null)
    else if (wasEditing.current) {
      setLastAddition(pendingAddition.current)
      pendingAddition.current = null
    }
    // The modal restores focus unless its opener left the roster.
    if (
      state?.focusAddCharacter ||
      (wasEditing.current &&
        !editorOpen &&
        document.activeElement === document.body)
    )
      addButtonRef.current?.focus()
    wasEditing.current = editorOpen
  }, [editorOpen, state])

  const editCharacter = useCallback(
    (characterKey: CharacterKey | null) => {
      if (characterKey === null) return
      const character = database.chars.get(characterKey)
      if (!character) {
        database.chars.getOrCreate(characterKey)
        pendingAddition.current = characterKey
      }
      navigate(`/characters/${characterKey}`)
    },
    [database.chars, navigate]
  )
  const charKeys = useDataManagerKeys(database.chars)
  const { names, nameOrder } = useCharacterNames()
  const totalCharNum = charKeys.length
  const { specialtyType, attribute, rarity, sortType, ascending } =
    displayCharacter
  const {
    matches: filteredCharKeys,
    charSpecialtyTotals,
    attributeTotals,
    rarityTotals,
  } = useMemo(() => {
    const results = filterCharacters(
      charKeys,
      displayCharacter,
      filterFunction(
        { name: deferredSearchTerm },
        characterFilterConfigs(database, names)
      )
    )
    results.matches.sort(
      sortFunction(
        characterSortMap[sortType] ?? [],
        ascending,
        characterSortConfigs(database, nameOrder),
        ['new']
      )
    )
    return results
  }, [
    displayCharacter,
    charKeys,
    deferredSearchTerm,
    database,
    names,
    nameOrder,
    sortType,
    ascending,
  ])
  const brPt = useMediaQueryUp()
  const { numShow, setTriggerElement } = useInfScroll(
    numToShowMap[brPt],
    filteredCharKeys.length
  )
  const charKeysToShow = useMemo(
    () => filteredCharKeys.slice(0, numShow),
    [filteredCharKeys, numShow]
  )

  const noMatches = totalCharNum > 0 && !filteredCharKeys.length
  const hiddenAddition =
    lastAddition &&
    charKeys.includes(lastAddition) &&
    !filteredCharKeys.includes(lastAddition)
      ? lastAddition
      : null

  function clearAll() {
    database.displayCharacter.set({
      specialtyType: [...allSpecialtyKeys],
      attribute: [...allAttributeKeys],
      rarity: [...allCharacterRarityKeys],
    })
    setSearchTerm('')
    searchInput.current?.focus()
  }
  const clearAllButton = (
    <Button onClick={clearAll} sx={{ minHeight: { xs: 44, md: 32 } }}>
      {t('ui:clearAll')}
    </Button>
  )
  const additionNotice = hiddenAddition && (
    <Alert
      severity="info"
      aria-live="polite"
      closeText={t('ui:close')}
      onClose={() => {
        setLastAddition(null)
        addButtonRef.current?.focus()
      }}
      slotProps={{ closeButton: { sx: { width: 44, height: 44 } } }}
    >
      <Box
        sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
      >
        {t('roster.hiddenAddition', { name: names[hiddenAddition] })}
        {clearAllButton}
      </Box>
    </Alert>
  )
  const addButton = (
    <Button
      ref={addButtonRef}
      size={totalCharNum ? 'small' : 'medium'}
      sx={{
        minHeight: { xs: 44, md: 32 },
        whiteSpace: 'nowrap',
        '@media (max-width: 359px)': {
          '& .MuiButton-startIcon': { display: 'none' },
        },
      }}
      onClick={() => setnewCharacter(true)}
      startIcon={<AddIcon />}
    >
      {t('addNew')}
    </Button>
  )

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      {characterKey && (
        <CharacterEditorDialog
          characterKey={characterKey}
          onClose={closeEditor}
        >
          <RosterEditor characterKey={characterKey} onClose={closeEditor} />
        </CharacterEditorDialog>
      )}
      <CharacterSingleSelectionModal
        title={t('addNew')}
        show={newCharacter}
        onHide={() => setnewCharacter(false)}
        onSelect={editCharacter}
        newFirst={true}
      />
      {totalCharNum > 0 && (
        <CommandBar
          chips={
            <>
              {!!chips.length && (
                <Box
                  sx={{
                    maxHeight: { xs: 'min(6rem, 18dvh)', sm: 'none' },
                    overflowY: 'auto',
                  }}
                >
                  <ActiveFilterChips
                    chips={chips}
                    onClearAll={
                      noMatches || hiddenAddition ? undefined : clearAll
                    }
                  />
                </Box>
              )}
              {additionNotice}
            </>
          }
        >
          <Box
            sx={{
              flex: compact ? '1 1 176px' : '0 0 200px',
              minWidth: 0,
              '& .MuiInputBase-root': { minHeight: compact ? 44 : 32 },
            }}
          >
            <CommandBarSearch
              width={1}
              inputRef={searchInput}
              value={searchTerm}
              onChange={setSearchTerm}
              label={t('characterName')}
            />
          </Box>
          {compact && addButton}
          <CharacterFilters>
            <CharSpecialtyToggle
              onChange={(specialtyType) =>
                database.displayCharacter.set({ specialtyType })
              }
              value={specialtyType}
              totals={charSpecialtyTotals}
            />
            <ElementToggle
              onChange={(attribute) =>
                database.displayCharacter.set({ attribute })
              }
              value={attribute}
              totals={attributeTotals}
            />
            <CharacterRarityToggle
              onChange={(rarity) => database.displayCharacter.set({ rarity })}
              value={rarity}
              totals={rarityTotals}
            />
          </CharacterFilters>
          <Box
            sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1 }}
          >
            <CommandBarCount
              count={filteredCharKeys.length}
              total={totalCharNum}
              label={t('roster.agents', { count: totalCharNum })}
              compact={compact}
            />
            <SortByButton
              focusMenu
              compact={compactSort}
              sx={characterSortSx}
              size="small"
              sortKeys={[...sortKeys] as CharacterSortKey[]}
              value={sortType}
              onChange={(sortType) => {
                if (sortType !== 'new')
                  database.displayCharacter.set({ sortType })
              }}
              ascending={ascending}
              onChangeAsc={(ascending) =>
                database.displayCharacter.set({ ascending })
              }
            />
            {!compact && addButton}
          </Box>
        </CommandBar>
      )}
      {!filteredCharKeys.length && (
        <Stack
          spacing={1.5}
          sx={{ py: 6, px: 2, textAlign: 'center', alignItems: 'center' }}
        >
          <Typography variant="h5" component="h2">
            {noMatches ? t('roster.noMatches') : t('roster.empty')}
          </Typography>
          {noMatches ? !hiddenAddition && clearAllButton : addButton}
        </Stack>
      )}
      <Suspense fallback={<CharacterLoading />}>
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(auto-fill, minmax(340px, 1fr))',
            },
          }}
        >
          {charKeysToShow.map((charKey) => (
            <CharacterCard
              key={charKey}
              characterKey={charKey}
              onClick={editCharacter}
            />
          ))}
        </Box>
      </Suspense>
      {filteredCharKeys.length !== charKeysToShow.length && (
        <Skeleton
          ref={(node) => {
            if (!node) return
            setTriggerElement(node)
          }}
          sx={{ borderRadius: 1 }}
          variant="rectangular"
          width="100%"
          height={100}
        />
      )}
    </Box>
  )
}
