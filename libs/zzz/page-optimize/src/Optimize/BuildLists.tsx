import type { GeneratedBuildList, SavedBuild } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useSavedBuilds,
} from '@genshin-optimizer/zzz/db-ui'
import { Box, Button, Typography } from '@mui/material'
import { type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PinnedBuild } from './BuildSummary'
import GeneratedBuildsDisplay from './GeneratedBuildsDisplay'
import { type Pin, pinnedButtonId } from './PinButton'
import { SavedBuilds } from './SavedBuilds'
import { savedBuildName } from './savedBuildName'

/**
 * The search results and the saved builds. One build of either list can be
 * what all others are compared with, instead of the equipped gear.
 */
export function BuildLists({
  results,
  current,
  children,
}: {
  results: GeneratedBuildList | undefined
  current: boolean
  /** Takes the place of missing results. */
  children: ReactNode
}) {
  const saved = useSavedBuilds(useCharacterContext()!.key)
  const [pin, setPin] = useState<Pin>()
  const pinned = usePinnedBuild(pin, results, saved)
  // A later build can get the ID of a deleted one.
  if (pin && !pinned) setPin(undefined)
  const comparable = (results?.builds.length ?? 0) + saved.length > 1
  return (
    <>
      {pinned && <ComparingWith name={pinned.name} onPin={setPin} />}
      {results ? (
        <GeneratedBuildsDisplay
          current={current}
          generatedBuildList={results}
          pinned={pinned}
          onPin={comparable ? setPin : undefined}
        />
      ) : (
        children
      )}
      <SavedBuilds
        builds={saved}
        pinned={pinned}
        onPin={comparable ? setPin : undefined}
      />
    </>
  )
}

/** Nothing once the build is gone from its list. */
function usePinnedBuild(
  pin: Pin | undefined,
  results: GeneratedBuildList | undefined,
  saved: SavedBuild[]
) {
  const { t } = useTranslation('page_optimize')
  return useMemo((): PinnedBuild | undefined => {
    if (pin?.list === 'saved') {
      const build = saved.find(({ id }) => id === pin.id)
      if (!build) return undefined
      const name = savedBuildName(t, build)
      return { build: build.gear, name, title: name }
    }
    if (!pin || pin.buildDate !== results?.buildDate) return undefined
    const build = results.builds[pin.index]
    const number = pin.index + 1
    return (
      build && {
        build,
        value: build.value,
        hitValues: build.hitValues,
        name: t('buildNumberInText', { number }),
        title: t('buildNumber', { number }),
      }
    )
  }, [pin, results, saved, t])
}

function ComparingWith({
  name,
  onPin,
}: {
  name: string
  onPin: (pin: undefined) => void
}) {
  const { t } = useTranslation('page_optimize')
  return (
    <Box
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
    >
      <Typography role="status" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {t('comparingWith', { name })}
      </Typography>
      <Button
        variant="outlined"
        color="inherit"
        size="small"
        sx={{ minHeight: { xs: 44, sm: 32 } }}
        onClick={() => {
          // This button goes away. Keep the keyboard focus in the lists.
          document
            .getElementById(pinnedButtonId)
            ?.focus({ preventScroll: true })
          onPin(undefined)
        }}
      >
        {t('compareWithEquipped')}
      </Button>
    </Box>
  )
}
