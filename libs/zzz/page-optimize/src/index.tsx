import { useBoolState } from '@genshin-optimizer/common/react-util'
import { ImgIcon, useTitle } from '@genshin-optimizer/common/ui'
import {
  objKeyMap,
  shouldShowDevComponents,
} from '@genshin-optimizer/common/util'
import {
  DebugReadProvider,
  TagContext,
} from '@genshin-optimizer/game-opt/formula-ui'
import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { characterCircles } from '@genshin-optimizer/zzz/assets/characters'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Team } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  useCharacter,
  useDatabaseContext,
  useStableTeamSlice,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import { ValidatedTeams } from '@genshin-optimizer/zzz/db-ui/validated-teams'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import {
  CharCalcProvider,
  ResolvedOptTargetProvider,
  useSetFrameConditionals,
} from '@genshin-optimizer/zzz/formula-ui'
import { registerEnglish } from '@genshin-optimizer/zzz/i18n'
import '@genshin-optimizer/zzz/i18n/routes'
import { createBuildSolver } from '@genshin-optimizer/zzz/solver'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import {
  CharacterName,
  CharacterSingleSelectionModal,
} from '@genshin-optimizer/zzz/ui/character'
import { CommandBar } from '@genshin-optimizer/zzz/ui/command-bar'
import { NotFound } from '@genshin-optimizer/zzz/ui/not-found'
import CheckIcon from '@mui/icons-material/Check'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Box,
  Button,
  Menu,
  MenuItem,
  Tab,
  Tabs,
  ThemeProvider,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import {
  memo,
  Suspense,
  startTransition,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import page_optimize from '../../localization/assets/locales/en/page_optimize.json'
import { AddAgent, AgentChoice, useChooseAgent } from './AgentChoice'
import { CharacterOptDisplay } from './CharacterOptDisplay'
import { EnemyPickSession } from './Enemy/EnemyPickSession'
import { EquipSession, UndoEquip } from './Optimize/EquipSession'
import { type OptTargetHandle, OptTargetRow } from './OptTargetRow'
import type { OptimizeTab } from './optimizeSections'
import { setupSectionId, setupSectionKeys } from './optimizeSections'
import { activeColor, focusRing, optimizeTheme } from './optimizeTheme'
import {
  ResultsTabLabel,
  SearchButton,
  SearchFinished,
  SearchStopped,
} from './SearchControls'
import { createSearch, type SearchSnapshot } from './search'
import { SearchContext } from './useSearch'
import { useShownAgent } from './useShownAgent'

registerEnglish({ page_optimize })

const SwitchCharacter = memo(function SwitchCharacter({
  characterKey,
}: {
  characterKey: CharacterKey
}) {
  const { t } = useTranslation('charNames_gen')
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'))
  const [show, onShow, onHide] = useBoolState()
  const chooseAgent = useChooseAgent()
  return (
    <>
      <Button
        size="small"
        color={getCharacterMeta(characterKey).attribute}
        onClick={onShow}
        aria-label={compact ? t(characterKey) : undefined}
        startIcon={
          !compact && (
            <ImgIcon size={1.75} src={characterCircles[characterKey]} />
          )
        }
        sx={{
          flexShrink: 0,
          whiteSpace: 'nowrap',
          minWidth: 44,
          minHeight: { xs: 44, sm: 36 },
          px: { xs: 0.5, sm: 1.25 },
        }}
      >
        {compact ? (
          <ImgIcon size={2} src={characterCircles[characterKey]} />
        ) : (
          t(characterKey)
        )}
      </Button>
      <Suspense fallback={false}>
        <CharacterSingleSelectionModal
          show={show}
          onHide={onHide}
          onSelect={(key) => key !== characterKey && chooseAgent(key)}
        />
      </Suspense>
    </>
  )
})

type OpenAgent = {
  characterKey: CharacterKey
  tab: OptimizeTab
  setTab: (tab: OptimizeTab) => void
}

const OptimizePageContent = memo(function OptimizePageContent({
  characterKey,
  tab,
  setTab,
}: OpenAgent) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const search = useMemo(
    () => createSearch({ database, characterKey, solver: createBuildSolver() }),
    [database, characterKey]
  )
  // A search ends when the player switches agent or leaves the page. A layout
  // effect would also end it while a newly equipped piece loads its sheet.
  useEffect(() => search.cancel, [search])
  const [seen, setSeen] = useState<SearchSnapshot['results']>()
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'))
  const changeTab = useCallback(
    (tab: OptimizeTab) => {
      setSeen(search.get().results)
      startTransition(() => setTab(tab))
    },
    [search, setTab]
  )
  const startSearch = useCallback(() => {
    search.start()
    setTab('optimize')
  }, [search, setTab])
  const destination = useRef<string>(undefined)
  const openSetup = useCallback(
    (section: string) => {
      destination.current = section
      changeTab('setup')
    },
    [changeTab]
  )
  useEffect(() => {
    if (tab === 'setup' && destination.current)
      jumpToSection(destination.current)
    destination.current = undefined
  }, [tab])
  const searchButton = <SearchButton tab={tab} onStart={startSearch} />
  const targetRef = useRef<OptTargetHandle>(null)
  const sectionKeys = useMemo(
    () => setupSectionKeys(characterKey),
    [characterKey]
  )
  return (
    <SearchContext.Provider value={search}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <CommandBar
          chips={
            <>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: { xs: 0.5, sm: 2 },
                  flexWrap: { xs: 'wrap', sm: 'nowrap' },
                  minWidth: 0,
                }}
              >
                <Tabs
                  value={tab}
                  onChange={(_e, v: OptimizeTab) => changeTab(v)}
                  sx={{
                    minHeight: { xs: 44, sm: 32 },
                    flexShrink: 0,
                    '& .MuiTab-root': {
                      ...focusRing,
                      '&.Mui-selected': { color: activeColor },
                      minHeight: { xs: 44, sm: 32 },
                      py: 0,
                      px: 1.5,
                      minWidth: 'auto',
                    },
                    '& .MuiTabs-indicator': { bgcolor: activeColor },
                  }}
                >
                  <Tab value="setup" label={t('setup')} />
                  <Tab
                    value="optimize"
                    label={
                      <ResultsTabLabel hidden={tab === 'setup'} seen={seen} />
                    }
                  />
                </Tabs>
                {tab === 'setup' && <SetupJumpRow keys={sectionKeys} />}
                {compact && tab === 'optimize' && (
                  <Box sx={{ ml: 'auto' }}>{searchButton}</Box>
                )}
              </Box>
              <SearchStopped onStart={startSearch} />
            </>
          }
        >
          <SwitchCharacter characterKey={characterKey} />
          <OptTargetRow targetRef={targetRef} />
          <UndoEquip />
          {!compact && searchButton}
        </CommandBar>
        <SearchFinished hidden={tab === 'setup'} seen={seen} />
        <EnemyPickSession characterKey={characterKey}>
          <CharacterOptDisplay
            key={characterKey}
            tab={tab}
            sectionKeys={sectionKeys}
            targetRef={targetRef}
            openSetup={openSetup}
          />
        </EnemyPickSession>
      </Box>
    </SearchContext.Provider>
  )
})

/**
 * Links to each Setup section, highlighting every section currently on
 * screen (the board shows several side by side on wide windows).
 */
function SetupJumpRow({ keys }: { keys: string[] }) {
  const { t } = useTranslation('page_optimize')
  const theme = useTheme()
  const compact = useMediaQuery(theme.breakpoints.down('lg'))
  const [visible, setVisible] = useState(() => keys.slice(0, 1))
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const root = document.documentElement
    let observer: IntersectionObserver | undefined
    let margin: string | undefined
    let sections: (HTMLElement | null)[] = []
    const observeSections = () => {
      const style = getComputedStyle(root)
      const barBottom =
        Number.parseFloat(style.getPropertyValue('--zo-header-h') || '0') +
        Number.parseFloat(style.getPropertyValue('--zo-commandbar-h') || '0')
      const rootMargin = `-${barBottom + 24}px 0px -24px`
      const targets = keys.map((key) =>
        document.getElementById(setupSectionId(key))
      )
      if (
        rootMargin === margin &&
        targets.every((target, i) => sections[i] === target)
      )
        return
      observer?.disconnect()
      margin = rootMargin
      sections = targets
      const onScreen = new Set<string>()
      const current = new IntersectionObserver(
        (entries) => {
          if (current !== observer) return
          for (const { target, isIntersecting } of entries) {
            if (isIntersecting) onScreen.add(target.id)
            else onScreen.delete(target.id)
          }
          const next = keys.filter((key) => onScreen.has(setupSectionId(key)))
          setVisible((previous) =>
            previous.length === next.length &&
            previous.every((key, i) => key === next[i])
              ? previous
              : next
          )
        },
        { rootMargin }
      )
      observer = current
      for (const section of sections) if (section) current.observe(section)
    }
    observeSections()
    // Columns can remount sections, and sticky bar heights change on wrap.
    const changes = new MutationObserver(observeSections)
    const board = document.getElementById('opt-setup-board')
    if (board) changes.observe(board, { childList: true })
    changes.observe(root, { attributeFilter: ['style'] })
    return () => {
      changes.disconnect()
      observer?.disconnect()
      observer = undefined
    }
  }, [keys])
  if (compact) return <SetupSectionPicker keys={keys} visible={visible} />
  return (
    <Box
      component="nav"
      aria-label={t('setup')}
      sx={{
        display: 'flex',
        gap: 0.5,
        overflowX: 'auto',
        minWidth: 0,
        scrollbarWidth: 'none',
      }}
    >
      {keys.map((key) => {
        const active = visible.includes(key)
        return (
          <Button
            key={key}
            size="small"
            variant="text"
            color={active ? 'primary' : 'secondary'}
            aria-current={key === visible[0] ? 'location' : undefined}
            onClick={() => jumpToSection(key)}
            sx={{
              color: active ? activeColor : 'text.secondary',
              flexShrink: 0,
              whiteSpace: 'nowrap',
              py: 0.25,
              fontWeight: active ? 700 : 500,
              bgcolor: active ? 'rgba(30, 120, 200, 0.14)' : undefined,
            }}
          >
            {t(key)}
          </Button>
        )
      })}
    </Box>
  )
}

function jumpToSection(key: string) {
  const section = document.getElementById(setupSectionId(key))
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function SetupSectionPicker({
  keys,
  visible,
}: {
  keys: string[]
  visible: string[]
}) {
  const { t } = useTranslation('page_optimize')
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const menuId = useId()
  const destination = useRef<string | null>(null)
  return (
    <Box
      component="nav"
      aria-label={t('setup')}
      sx={{ minWidth: 0, flex: '1 1 98px' }}
    >
      <Button
        variant="outlined"
        size="small"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        aria-controls={anchor ? menuId : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        endIcon={<ExpandMoreIcon />}
        sx={{
          width: '100%',
          maxWidth: 216,
          minHeight: 44,
          color: 'text.primary',
          borderColor: 'text.secondary',
        }}
      >
        <Box component="span" sx={{ minWidth: 0, lineHeight: 1.25 }}>
          {t('sections')}
          {visible[0] && (
            <Typography
              component="span"
              variant="caption"
              noWrap
              sx={{ display: 'block', textTransform: 'none' }}
            >
              {t(visible[0])}
            </Typography>
          )}
        </Box>
      </Button>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        slotProps={{
          list: { id: menuId, 'aria-label': t('sections') },
          transition: {
            // Wait for the menu to restore focus and unlock scrolling.
            onExited: () => {
              if (destination.current) jumpToSection(destination.current)
              destination.current = null
            },
          },
        }}
      >
        {keys.map((key) => (
          <MenuItem
            key={key}
            selected={key === visible[0]}
            aria-current={key === visible[0] ? 'location' : undefined}
            onClick={() => {
              destination.current = key
              setAnchor(null)
            }}
            sx={{
              minHeight: 44,
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              gap: 1,
            }}
          >
            <CheckIcon
              fontSize="small"
              sx={{ visibility: visible.includes(key) ? 'visible' : 'hidden' }}
            />
            {t(key)}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  )
}

const teammateKeys = (team?: Team) =>
  team?.teammates.map((t) => t.characterKey) ?? []
const frameConditionals = (team?: Team) => team?.frames[0]?.conditionals ?? []

export default function PageOptimize() {
  const { database } = useDatabaseContext()
  const shown = useShownAgent()
  return <OptimizeSession key={database.dbIndex} {...shown} />
}

function OptimizeSession({
  agent,
  owned,
  unknown,
}: ReturnType<typeof useShownAgent>) {
  const [tab, setTab] = useState<OptimizeTab>('setup')
  return (
    // Like the open tab, on the outside to stay while new data is checked.
    <EquipSession agent={agent}>
      {unknown ? (
        <NotFound agent />
      ) : !agent ? (
        <AgentChoice />
      ) : owned ? (
        <ValidatedTeams>
          <OptimizeWorkspace characterKey={agent} tab={tab} setTab={setTab} />
        </ValidatedTeams>
      ) : (
        <AddAgent characterKey={agent} />
      )}
    </EquipSession>
  )
}

function OptimizeWorkspace({ characterKey, tab, setTab }: OpenAgent) {
  const { database } = useDatabaseContext()

  const { t } = useTranslation(['charNames_gen', 'page_optimize', 'sheet'])
  const character = useCharacter(characterKey)
  const team = useTeam(characterKey)
  useEffect(() => {
    if (team) return
    database.teams.getOrCreate(characterKey)
    setTab('setup')
  }, [characterKey, team, database.teams, setTab])
  useTitle(
    useMemo(() => {
      const charName = t(`charNames_gen:${characterKey}`)
      return charName ? `Optimize - ${charName}` : 'Optimize'
    }, [characterKey, t])
  )
  const charList = useStableTeamSlice(team, teammateKeys)
  const srcDstDisplayContextValue = useMemo(() => {
    const charDisplay = objKeyMap(charList, (ck) => (
      <CharacterName characterKey={ck} />
    ))
    return {
      srcDisplay: charDisplay,
      dstDisplay: charDisplay,
      // ZZZ: src is TagContext / teammate card; dst picker deferred (too confusing).
      showSrcPicker: false,
      showDstPicker: false,
    }
  }, [charList])

  const setConditionals = useSetFrameConditionals(characterKey)
  const setConditional = useCallback<SetConditionalFunc>(
    (sheet, condKey, src, dst, condValue) =>
      setConditionals([{ sheet, condKey, src, dst, condValue }]),
    [setConditionals]
  )
  const tag = useMemo<Tag>(
    () => ({
      src: characterKey,
      dst: characterKey,
      preset: 'preset0',
    }),
    [characterKey]
  )

  const conditionals = useStableTeamSlice(team, frameConditionals)
  const content = (
    <OptimizePageContent
      characterKey={characterKey}
      tab={tab}
      setTab={setTab}
    />
  )

  return (
    <Box>
      {character && team && (
        <CharacterContext.Provider value={character}>
          <TagContext.Provider value={tag}>
            <CharCalcProvider
              character={character}
              team={team}
              wengineId={character.equippedWengine}
              discIds={character.equippedDiscs}
            >
              <ResolvedOptTargetProvider team={team}>
                <SrcDstDisplayContext.Provider
                  value={srcDstDisplayContextValue}
                >
                  <ConditionalValuesContext.Provider value={conditionals}>
                    <SetConditionalContext.Provider value={setConditional}>
                      <ThemeProvider theme={optimizeTheme}>
                        {shouldShowDevComponents ? (
                          <DebugReadProvider>{content}</DebugReadProvider>
                        ) : (
                          content
                        )}
                      </ThemeProvider>
                    </SetConditionalContext.Provider>
                  </ConditionalValuesContext.Provider>
                </SrcDstDisplayContext.Provider>
              </ResolvedOptTargetProvider>
            </CharCalcProvider>
          </TagContext.Provider>
        </CharacterContext.Provider>
      )}
    </Box>
  )
}
