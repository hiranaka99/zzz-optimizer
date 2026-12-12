import {
  useDataEntryBase,
  useDataManagerKeys,
} from '@genshin-optimizer/common/database-ui'
import { useMediaQueryUp } from '@genshin-optimizer/common/react-util'
import { SortByButton, useInfScroll } from '@genshin-optimizer/common/ui'
import {
  filterFunction,
  objKeyMap,
  sortFunction,
} from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  allCharacterKeys,
  allCharacterRarityKeys,
  allSpecialtyKeys,
} from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { getCharStat } from '@genshin-optimizer/zzz/stats'
import type { CharacterSortKey } from '@genshin-optimizer/zzz/ui/character'
import {
  CharacterCard,
  CharacterSingleSelectionModal,
  characterFilterConfigs,
  characterSortConfigs,
  characterSortMap,
  useCharacterNames,
} from '@genshin-optimizer/zzz/ui/character'
import {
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
import { Box, Button, Skeleton, useMediaQuery, useTheme } from '@mui/material'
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
  const { t } = useTranslation('page_characters')
  const theme = useTheme()
  const compact = useMediaQuery(theme.breakpoints.down('md'))
  const compactSort = useMediaQuery(theme.breakpoints.down('lg'))
  const { database } = useDatabaseContext()
  const navigate = useNavigate()
  const { state } = useLocation()
  const addButtonRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (state?.focusAddCharacter) addButtonRef.current?.focus()
  }, [state])
  const {
    params: { characterKey: characterKeyRaw },
  } = useMatch({ path: '/characters/:characterKey', end: false }) ?? {
    params: {},
  }
  const displayCharacter = useDataEntryBase(database.displayCharacter)
  const [searchTerm, setSearchTerm] = useState('')
  const deferredSearchTerm = useDeferredValue(searchTerm)

  const characterKey = useMemo(() => {
    if (!characterKeyRaw) return null
    if (!allCharacterKeys.includes(characterKeyRaw as CharacterKey)) {
      navigate('/characters')
      return null
    }
    return characterKeyRaw as CharacterKey
  }, [characterKeyRaw, navigate])
  const [newCharacter, setnewCharacter] = useState(false)

  const editCharacter = useCallback(
    (characterKey: CharacterKey | null) => {
      if (characterKey === null) return
      const character = database.chars.get(characterKey)
      if (!character) {
        database.chars.getOrCreate(characterKey)
      }
      navigate(`/characters/${characterKey}`)
    },
    [database.chars, navigate]
  )
  const charKeys = useDataManagerKeys(database.chars)
  const { names, nameOrder } = useCharacterNames()
  const totalCharNum = charKeys.length
  const filteredCharKeys = useMemo(() => {
    const { attribute, specialtyType, rarity, sortType, ascending } =
      displayCharacter
    return charKeys
      .filter(
        filterFunction(
          { attribute, specialtyType, rarity, name: deferredSearchTerm },
          characterFilterConfigs(database, names)
        )
      )
      .sort(
        sortFunction(
          characterSortMap[sortType] ?? [],
          ascending,
          characterSortConfigs(database, nameOrder),
          ['new']
        )
      )
  }, [
    displayCharacter,
    charKeys,
    deferredSearchTerm,
    database,
    names,
    nameOrder,
  ])

  const { specialtyType, attribute, rarity, sortType, ascending } =
    displayCharacter

  const { charSpecialtyTotals, attributeTotals, rarityTotals } = useMemo(() => {
    const charSpecialtyTotals = objKeyMap(allSpecialtyKeys, () => 0)
    const attributeTotals = objKeyMap(allAttributeKeys, () => 0)
    const rarityTotals = objKeyMap(allCharacterRarityKeys, () => 0)
    for (const key of charKeys) {
      const { specialty, attribute, rarity } = getCharStat(key)
      charSpecialtyTotals[specialty]++
      attributeTotals[attribute]++
      rarityTotals[rarity]++
    }
    return { charSpecialtyTotals, attributeTotals, rarityTotals }
  }, [charKeys])
  const brPt = useMediaQueryUp()
  const { numShow, setTriggerElement } = useInfScroll(
    numToShowMap[brPt],
    filteredCharKeys.length
  )
  const charKeysToShow = useMemo(
    () => filteredCharKeys.slice(0, numShow),
    [filteredCharKeys, numShow]
  )

  const addButton = (
    <Button
      ref={addButtonRef}
      size="small"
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
        <Suspense fallback={null}>
          <RosterEditor
            characterKey={characterKey}
            onClose={() => navigate('/characters')}
          />
        </Suspense>
      )}
      <Suspense fallback={false}>
        <CharacterSingleSelectionModal
          show={newCharacter}
          onHide={() => setnewCharacter(false)}
          onSelect={editCharacter}
          newFirst={true}
        />
      </Suspense>
      <CommandBar>
        <Box
          sx={{
            flex: compact ? '1 1 176px' : '0 0 200px',
            minWidth: 0,
            '& .MuiInputBase-root': { minHeight: compact ? 44 : 32 },
          }}
        >
          <CommandBarSearch
            width={1}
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
        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1 }}>
          <CommandBarCount
            count={filteredCharKeys.length}
            total={totalCharNum}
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
      <Suspense
        fallback={
          <Skeleton
            variant="rectangular"
            sx={{ width: '100%', height: '100%', minHeight: 5000 }}
          />
        }
      >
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
