import {
  useDataEntryBase,
  useDataManagerKeys,
} from '@genshin-optimizer/common/database-ui'
import { useMediaQueryUp } from '@genshin-optimizer/common/react-util'
import { SortByButton, useInfScroll } from '@genshin-optimizer/common/ui'
import {
  catTotal,
  filterFunction,
  sortFunction,
} from '@genshin-optimizer/common/util'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  allCharacterKeys,
  allCharacterRarityKeys,
  allSpecialtyKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  useCharacter,
  useDatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import {
  CharacterEditor,
  CharCalcProvider,
} from '@genshin-optimizer/zzz/formula-ui'
import { getCharStat } from '@genshin-optimizer/zzz/stats'
import { StatHighlightContext } from '@genshin-optimizer/zzz/ui'
import type { CharacterSortKey } from '@genshin-optimizer/zzz/ui/character'
import {
  CharacterCard,
  CharacterSingleSelectionModal,
  characterFilterConfigs,
  characterSortConfigs,
  characterSortMap,
} from '@genshin-optimizer/zzz/ui/character'
import {
  CommandBar,
  CommandBarCount,
  CommandBarSearch,
  CommandBarSpacer,
} from '@genshin-optimizer/zzz/ui/command-bar'
import {
  CharacterRarityToggle,
  CharSpecialtyToggle,
  ElementToggle,
} from '@genshin-optimizer/zzz/ui/toggles'
import AddIcon from '@mui/icons-material/Add'
import { Box, Button, Skeleton } from '@mui/material'
import {
  Suspense,
  useCallback,
  useDeferredValue,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useMatch, useNavigate } from 'react-router-dom'

const numToShowMap = { xs: 1, sm: 2, md: 2, lg: 3, xl: 12 }
const sortKeys = Object.keys(characterSortMap)
const compactToggleSx = {
  '& .MuiToggleButton-root': { py: 0.25, px: 0.75, minWidth: 0, gap: 0.5 },
}

export default function PageCharacter() {
  const { t } = useTranslation('page_characters')
  const { database } = useDatabaseContext()
  const navigate = useNavigate()
  const {
    params: { characterKey: characterKeyRaw },
  } = useMatch({ path: '/characters/:characterKey', end: false }) ?? {
    params: {},
  }
  const displayCharacter = useDataEntryBase(database.displayCharacter)
  const [searchTerm, setSearchTerm] = useState('')
  const deferredSearchTerm = useDeferredValue(searchTerm)

  const [statHighlight, setStatHighlight] = useState('')
  const statHLContextObj = useMemo(
    () => ({ statHighlight, setStatHighlight }),
    [statHighlight, setStatHighlight]
  )

  const characterKey = useMemo(() => {
    if (!characterKeyRaw) return null
    if (!allCharacterKeys.includes(characterKeyRaw as CharacterKey)) {
      navigate('/characters')
      return null
    }
    return characterKeyRaw as CharacterKey
  }, [characterKeyRaw, navigate])
  const character = useCharacter(characterKey ?? undefined)
  const team =
    useTeam(characterKey ?? undefined) ??
    (characterKey && database.teams.getOrCreate(characterKey))
  const tag = useMemo<Tag>(
    () => ({
      src: characterKey,
      dst: characterKey,
      preset: 'preset0',
    }),
    [characterKey]
  )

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
  const totalCharNum = charKeys.length
  const filteredCharKeys = useMemo(() => {
    const { attribute, specialtyType, rarity, sortType, ascending } =
      displayCharacter
    return charKeys
      .filter(
        filterFunction(
          { attribute, specialtyType, rarity, name: deferredSearchTerm },
          characterFilterConfigs(database)
        )
      )
      .sort(
        sortFunction(
          characterSortMap[sortType] ?? [],
          ascending,
          characterSortConfigs(database),
          ['new']
        )
      )
  }, [displayCharacter, charKeys, deferredSearchTerm, database])

  const { specialtyType, attribute, rarity, sortType, ascending } =
    displayCharacter

  const charSpecialtyTotals = useMemo(
    () =>
      catTotal(allSpecialtyKeys, (sk) =>
        database.chars.entries.forEach(([id, char]) => {
          const specialty = getCharStat(char.key).specialty
          sk[specialty].total++
          if (database.chars.keys.includes(id)) sk[specialty].current++
        })
      ),
    [database]
  )

  const attributeTotals = useMemo(
    () =>
      catTotal(allAttributeKeys, (ct) =>
        Object.entries(database.chars.data).forEach(([ck]) => {
          const attribute = getCharStat(ck).attribute
          ct[attribute].total++
          if (database.chars.keys.includes(ck)) ct[attribute].current++
        })
      ),
    [database]
  )

  const rarityTotals = useMemo(
    () =>
      catTotal(allCharacterRarityKeys, (ct) =>
        Object.entries(database.chars.data).forEach(([ck]) => {
          const rarity = getCharStat(ck).rarity
          ct[rarity].total++
          if (database.chars.keys.includes(ck)) ct[rarity].current++
        })
      ),
    [database]
  )
  const brPt = useMediaQueryUp()
  const { numShow, setTriggerElement } = useInfScroll(
    numToShowMap[brPt],
    filteredCharKeys.length
  )
  const charKeysToShow = useMemo(
    () => filteredCharKeys.slice(0, numShow),
    [filteredCharKeys, numShow]
  )

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      {characterKey && character && team && (
        <TagContext.Provider value={tag}>
          <StatHighlightContext.Provider value={statHLContextObj}>
            <CharCalcProvider
              character={character}
              team={team}
              wengineId={character.equippedWengine}
              discIds={character.equippedDiscs}
            >
              <CharacterEditor
                characterKey={characterKey}
                onClose={() => navigate('/characters')}
              />
            </CharCalcProvider>
          </StatHighlightContext.Provider>
        </TagContext.Provider>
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
        <CommandBarSearch
          value={searchTerm}
          onChange={setSearchTerm}
          label={t('characterName')}
        />
        <CharSpecialtyToggle
          onChange={(specialtyType) =>
            database.displayCharacter.set({ specialtyType })
          }
          value={specialtyType}
          totals={charSpecialtyTotals}
          size="small"
          sx={compactToggleSx}
        />
        <ElementToggle
          onChange={(attribute) => database.displayCharacter.set({ attribute })}
          value={attribute}
          totals={attributeTotals}
          size="small"
          sx={compactToggleSx}
        />
        <CharacterRarityToggle
          onChange={(rarity) => database.displayCharacter.set({ rarity })}
          value={rarity}
          totals={rarityTotals}
          size="small"
          sx={compactToggleSx}
        />
        <CommandBarSpacer />
        <CommandBarCount count={filteredCharKeys.length} total={totalCharNum} />
        <SortByButton
          size="small"
          sortKeys={[...sortKeys] as CharacterSortKey[]}
          value={sortType}
          onChange={(sortType) => {
            if (sortType !== 'new') database.displayCharacter.set({ sortType })
          }}
          ascending={ascending}
          onChangeAsc={(ascending) =>
            database.displayCharacter.set({ ascending })
          }
        />
        <Button
          size="small"
          onClick={() => setnewCharacter(true)}
          startIcon={<AddIcon />}
        >
          {t('addNew')}
        </Button>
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
              onClick={() => navigate(`${charKey}`)}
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
