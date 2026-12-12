import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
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
import { characterAsset } from '@genshin-optimizer/zzz/assets'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedCharacter, Team } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  useCharacter,
  useDatabaseContext,
  useTeam,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import {
  getConditional,
  isMember,
  isSheet,
  type Tag,
} from '@genshin-optimizer/zzz/formula'
import { CharCalcProvider } from '@genshin-optimizer/zzz/formula-ui'
import { getCharStat } from '@genshin-optimizer/zzz/stats'
import {
  CharacterName,
  CharacterSingleSelectionModal,
  CommandBar,
} from '@genshin-optimizer/zzz/ui'
import { Box, Button, Tab, Tabs, ThemeProvider } from '@mui/material'
import {
  Suspense,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { CharacterOptDisplay } from './CharacterOptDisplay'
import { OptTargetRow } from './OptTargetRow'
import type { OptimizeTab } from './optimizeSections'
import { setupSectionId, setupSectionKeys } from './optimizeSections'
import { activeColor, focusRing, optimizeTheme } from './optimizeTheme'

function OptimizePageContent({
  character,
  onSwitchCharacter,
}: {
  character: ICachedCharacter
  onSwitchCharacter: () => void
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const [tab, setTab] = useState<OptimizeTab>('setup')
  const characterKey = character.key
  const sectionKeys = useMemo(
    () => setupSectionKeys(characterKey),
    [characterKey]
  )
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <CommandBar
        chips={
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              minWidth: 0,
            }}
          >
            <Tabs
              value={tab}
              onChange={(_e, v: OptimizeTab) =>
                startTransition(() => setTab(v))
              }
              sx={{
                minHeight: 32,
                flexShrink: 0,
                '& .MuiTab-root': {
                  ...focusRing,
                  '&.Mui-selected': { color: activeColor },
                  minHeight: 32,
                  py: 0,
                  px: 1.5,
                  minWidth: 'auto',
                },
                '& .MuiTabs-indicator': { bgcolor: activeColor },
              }}
            >
              <Tab value="setup" label={t('setup')} />
              <Tab value="optimize" label={t('optTab')} />
            </Tabs>
            {tab === 'setup' && <SetupJumpRow keys={sectionKeys} />}
          </Box>
        }
      >
        <Button
          size="small"
          color={getCharStat(characterKey).attribute}
          onClick={onSwitchCharacter}
          startIcon={
            <ImgIcon size={1.75} src={characterAsset(characterKey, 'circle')} />
          }
          sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
        >
          {t(`charNames_gen:${characterKey}`)}
        </Button>
        <OptTargetRow />
      </CommandBar>
      <CharacterOptDisplay key={characterKey} tab={tab} />
    </Box>
  )
}

/**
 * Links to each Setup section, highlighting every section currently on
 * screen (the board shows several side by side on wide windows).
 */
function SetupJumpRow({ keys }: { keys: string[] }) {
  const { t } = useTranslation('page_optimize')
  const [visible, setVisible] = useState<string[]>(keys.slice(0, 1))
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const root = document.documentElement
    let observer: IntersectionObserver
    const observeSections = () => {
      observer?.disconnect()
      const style = getComputedStyle(root)
      const barBottom =
        Number.parseFloat(style.getPropertyValue('--zo-header-h') || '0') +
        Number.parseFloat(style.getPropertyValue('--zo-commandbar-h') || '0')
      const onScreen = new Set<string>()
      observer = new IntersectionObserver(
        (entries) => {
          for (const { target, isIntersecting } of entries) {
            if (isIntersecting) onScreen.add(target.id)
            else onScreen.delete(target.id)
          }
          setVisible(keys.filter((key) => onScreen.has(setupSectionId(key))))
        },
        { rootMargin: `-${barBottom + 24}px 0px -24px` }
      )
      for (const key of keys) {
        const section = document.getElementById(setupSectionId(key))
        if (section) observer.observe(section)
      }
    }
    observeSections()
    // Columns can remount sections, and sticky bar heights change on wrap.
    const changes = new MutationObserver(observeSections)
    const board = document.getElementById('opt-setup-board')
    if (board) changes.observe(board, { childList: true })
    changes.observe(root, { attributeFilter: ['style'] })
    return () => {
      changes.disconnect()
      observer.disconnect()
    }
  }, [keys])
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
            onClick={() =>
              document
                .getElementById(setupSectionId(key))
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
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

const teammateKeys = (team?: Team) =>
  team?.teammates.map((t) => t.characterKey) ?? []
const frameConditionals = (team?: Team) => team?.frames[0]?.conditionals ?? []

export default function PageOptimize() {
  const { database } = useDatabaseContext()
  const optCharKey = useDataEntryBase(
    database.dbMeta,
    (meta) => meta.optCharKey
  )
  const characterKey = optCharKey ?? allCharacterKeys[0]
  const [show, onShow, onHide] = useBoolState()
  const setCharacterKey = useCallback(
    (ck: CharacterKey | null) =>
      database.dbMeta.set({ optCharKey: ck === null ? undefined : ck }),
    [database.dbMeta]
  )

  const { t } = useTranslation('charNames_gen')
  // Load tooltip translations
  useTranslation('tooltips_gen')
  const character = useCharacter(characterKey)
  useEffect(() => {
    if (characterKey && !character) database.chars.getOrCreate(characterKey)
  }, [characterKey, character, database.chars])
  const team = useTeam(characterKey)
  useEffect(() => {
    if (characterKey && !team) database.teams.getOrCreate(characterKey)
  }, [characterKey, team, database.teams])
  useTitle(
    useMemo(() => {
      const charName = characterKey && t(`charNames_gen:${characterKey}`)
      return charName ? `Optimize - ${charName}` : 'Optimize'
    }, [characterKey, t])
  )
  const charList = useTeamSlice(team, teammateKeys)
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

  const setConditional = useCallback<SetConditionalFunc>(
    (
      sheet: string,
      condKey: string,
      src: string,
      dst: string | null,
      condValue: number
    ) => {
      if (!isSheet(sheet) || !isMember(src) || !(dst === null || isMember(dst)))
        return
      const cond = getConditional(sheet, condKey)
      if (!cond) return

      database.teams.setFrameConditional(
        characterKey,
        0,
        sheet,
        condKey,
        src,
        dst,
        condValue
      )
    },
    [characterKey, database.teams]
  )
  const tag = useMemo<Tag>(
    () => ({
      src: characterKey,
      dst: characterKey,
      preset: 'preset0',
    }),
    [characterKey]
  )

  const conditionals = useTeamSlice(team, frameConditionals)

  return (
    <Box>
      <Suspense fallback={false}>
        <CharacterSingleSelectionModal
          show={show}
          onHide={onHide}
          onSelect={setCharacterKey}
        />
      </Suspense>
      {character && team && (
        <CharacterContext.Provider value={character}>
          <TagContext.Provider value={tag}>
            <CharCalcProvider
              character={character}
              team={team}
              wengineId={character.equippedWengine}
              discIds={character.equippedDiscs}
            >
              <SrcDstDisplayContext.Provider value={srcDstDisplayContextValue}>
                <ConditionalValuesContext.Provider value={conditionals}>
                  <SetConditionalContext.Provider value={setConditional}>
                    <ThemeProvider theme={optimizeTheme}>
                      {shouldShowDevComponents ? (
                        <DebugReadProvider>
                          <OptimizePageContent
                            character={character}
                            onSwitchCharacter={onShow}
                          />
                        </DebugReadProvider>
                      ) : (
                        <OptimizePageContent
                          character={character}
                          onSwitchCharacter={onShow}
                        />
                      )}
                    </ThemeProvider>
                  </SetConditionalContext.Provider>
                </ConditionalValuesContext.Provider>
              </SrcDstDisplayContext.Provider>
            </CharCalcProvider>
          </TagContext.Provider>
        </CharacterContext.Provider>
      )}
    </Box>
  )
}
