import {
  useDataEntryBase,
  useDataManagerKeys,
} from '@genshin-optimizer/common/database-ui'
import { useMediaQueryUp } from '@genshin-optimizer/common/react-util'
import { SortByButton, useInfScroll } from '@genshin-optimizer/common/ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  allCharacterKeys,
  allCharacterRarityKeys,
  allSpecialtyKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import '@genshin-optimizer/zzz/i18n/routes'
import type { CharacterSortKey } from '@genshin-optimizer/zzz/ui/character'
import {
  CharacterCard,
  CharacterEditorDialog,
  CharacterSingleSelectionModal,
  characterSortMap,
  useCharacterFilterChips,
  useCharacterQuery,
} from '@genshin-optimizer/zzz/ui/character'
import { CharacterLoading } from '@genshin-optimizer/zzz/ui/character-loading'
import {
  ActiveFilterChips,
  ClearAllButton,
  CommandBar,
  CommandBarCount,
  CommandBarSearch,
} from '@genshin-optimizer/zzz/ui/command-bar'
import { NotFound } from '@genshin-optimizer/zzz/ui/not-found'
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
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useMatch, useNavigate } from 'react-router-dom'

const loadValidation = () =>
  import('@genshin-optimizer/zzz/db-ui/validated-teams')
const ValidatedTeams = lazy(() =>
  loadValidation().then(({ ValidatedTeams }) => ({ default: ValidatedTeams }))
)
const RosterEditor = lazy(async () => {
  const [{ ValidatedTeams }, { RosterEditor }] = await Promise.all([
    loadValidation(),
    import('@genshin-optimizer/zzz/formula-ui/roster-editor'),
  ])
  return {
    default: (props: React.ComponentProps<typeof RosterEditor>) => (
      <ValidatedTeams>
        <RosterEditor {...props} />
      </ValidatedTeams>
    ),
  }
})

const numToShowMap = { xs: 3, sm: 6, md: 6, lg: 9, xl: 12 }
const sortKeys = Object.keys(characterSortMap)

export default function PageCharacter() {
  const requestedKey = useMatch('/characters/*')?.params['*']?.replace(
    /\/+$/,
    ''
  )
  return requestedKey &&
    !allCharacterKeys.some((key) => key === requestedKey) ? (
    <NotFound agent />
  ) : (
    <Roster requestedKey={requestedKey} />
  )
}

function Roster({ requestedKey }: { requestedKey: string | undefined }) {
  const { t } = useTranslation(['page_characters', 'ui', 'charNames_gen'])
  const theme = useTheme()
  const compact = useMediaQuery(theme.breakpoints.down('md'))
  const compactSort = useMediaQuery(theme.breakpoints.down('lg'))
  const { database } = useDatabaseContext()
  const locked = useInventoryLocked()
  const navigate = useNavigate()
  const { state } = useLocation()
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const charKeys = useDataManagerKeys(database.chars)
  const characterKey = charKeys.find((key) => key === requestedKey)
  useEffect(() => {
    if (requestedKey && !characterKey)
      navigate('/characters', {
        replace: true,
        state: { focusAddCharacter: true },
      })
  }, [requestedKey, characterKey, navigate])
  const displayCharacter = useDataEntryBase(database.displayCharacter)
  const [searchTerm, setSearchTerm] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const { chips, activeCount } = useCharacterFilterChips(
    displayCharacter,
    searchTerm,
    (changes) => database.displayCharacter.set(changes),
    () => setSearchTerm(''),
    searchInput
  )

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
        if (!database.canEditInventory()) return
        database.chars.getOrCreate(characterKey)
        pendingAddition.current = characterKey
      }
      navigate(`/characters/${characterKey}`)
    },
    [database, navigate]
  )
  const totalCharNum = charKeys.length
  const { specialtyType, attribute, rarity, sortType, ascending } =
    displayCharacter
  const {
    names,
    matches: filteredCharKeys,
    charSpecialtyTotals,
    attributeTotals,
    rarityTotals,
  } = useCharacterQuery(charKeys, displayCharacter, searchTerm)
  const brPt = useMediaQueryUp()
  const { numShow, setTriggerElement } = useInfScroll(
    numToShowMap[brPt],
    filteredCharKeys.length
  )
  const charKeysToShow = useMemo(
    () => filteredCharKeys.slice(0, numShow),
    [filteredCharKeys, numShow]
  )

  const resultCount = (
    <CommandBarCount
      count={filteredCharKeys.length}
      total={totalCharNum}
      label={t('roster.agents', { count: totalCharNum })}
      compact={compact}
    />
  )
  const noMatches = totalCharNum > 0 && !filteredCharKeys.length
  const hiddenAddition =
    lastAddition &&
    charKeys.includes(lastAddition) &&
    !filteredCharKeys.includes(lastAddition)
      ? lastAddition
      : null

  function resetFilters() {
    database.displayCharacter.set({
      specialtyType: [...allSpecialtyKeys],
      attribute: [...allAttributeKeys],
      rarity: [...allCharacterRarityKeys],
    })
  }
  function clearAll() {
    resetFilters()
    setSearchTerm('')
    searchInput.current?.focus()
  }
  const clearAllButton = <ClearAllButton onClick={clearAll} />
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
      disabled={locked}
      size={totalCharNum ? 'small' : 'medium'}
      sx={{
        minHeight: { xs: 44, md: 32 },
        whiteSpace: 'nowrap',
        '@media (max-width: 359px)': {
          px: 0.5,
          '& .MuiButton-startIcon': { ml: 0, mr: 0.25 },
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
      {characterKey ? (
        <CharacterEditorDialog
          characterKey={characterKey}
          onClose={closeEditor}
        >
          <RosterEditor characterKey={characterKey} onClose={closeEditor} />
        </CharacterEditorDialog>
      ) : database.needsFormulaValidation ? (
        <Suspense fallback={null}>
          <ValidatedTeams />
        </Suspense>
      ) : null}
      <CharacterSingleSelectionModal
        title={t('addNew')}
        show={newCharacter && !locked}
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
          <CharacterFilters
            count={resultCount}
            activeCount={activeCount}
            onReset={resetFilters}
          >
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
            {resultCount}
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
          {charKeysToShow.map((charKey, index) => (
            <CharacterCard
              key={charKey}
              characterKey={charKey}
              imagePriority={
                index === 0
                  ? 'high'
                  : index < (numToShowMap[brPt] * 2) / 3
                    ? 'auto'
                    : undefined
              }
              onClick={editCharacter}
              optimizeLink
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
