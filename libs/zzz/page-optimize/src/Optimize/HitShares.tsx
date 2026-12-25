import { valueString } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  type BuildGear,
  countedHits,
  type GeneratedBuild,
  type GeneratedBuildList,
  type SearchedHit,
  stunnedStatesDiffer,
} from '@genshin-optimizer/zzz/db'
import {
  HitStunned,
  type ResolvedTargetHit,
  SetupOwnerTag,
  shareTexts,
  TargetHitLabel,
  useEquippedHitTotals,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { AgentTargetProvider } from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { Box, Typography } from '@mui/material'
import { Suspense, useId, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  changeText,
  type PinnedBuild,
  useTargetDependsOnGear,
} from './BuildSummary'
import { BuildCalc } from './CurrentScore'

/** What the hits of a build are compared with. */
type Baseline = {
  /** What each hit adds to it, in the order of the build's hits. */
  values: readonly number[]
  /** Its name within a sentence. Missing for the equipped gear. */
  name?: string
}

type SharedHit = SearchedHit & Partial<Pick<ResolvedTargetHit, 'tag'>>

/** Each hit's part of a build's total, and what it gained or lost. */
function HitShares({
  hits,
  values,
  base,
  now = false,
}: {
  hits: readonly SharedHit[]
  /** What each hit adds to the total. */
  values: readonly number[]
  base?: Baseline
  /** Next to the hits of an older search, say that these are those of today. */
  now?: boolean
}) {
  const { t } = useTranslation('page_optimize')
  const titleId = useId()
  const shares = shareTexts(values)
  const differ = stunnedStatesDiffer(hits)
  const title = !base
    ? t('hitShares.title')
    : base.name
      ? t('hitShares.vsBuild', { name: base.name })
      : t('hitShares.vsEquipped')
  return (
    <Box
      sx={{
        // Phones have them right below the score, others below the whole row
        order: { sm: 1 },
        flexBasis: '100%',
        minWidth: 0,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <Typography id={titleId} variant="body2" color="textSecondary">
        {now && `${t('scoreNow')} `}
        {title}
      </Typography>
      <Box
        component="ul"
        aria-labelledby={titleId}
        sx={{
          m: 0,
          p: 0,
          listStyle: 'none',
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fill, minmax(min(100%, 24rem), 1fr))',
          columnGap: 4,
          typography: 'body2',
        }}
      >
        {hits.map((hit, i) => (
          <Box
            key={i}
            component="li"
            sx={{
              display: 'flex',
              flexWrap: differ ? { xs: 'wrap', sm: 'nowrap' } : undefined,
              alignItems: 'center',
              columnGap: 0.75,
              py: 0.25,
            }}
          >
            {/* The label can only shrink in a flex box */}
            <Box
              sx={{
                display: 'flex',
                minWidth: 0,
                overflowWrap: 'anywhere',
                // It shrinks instead of wrapping the line
                flex: differ ? { xs: '1 1 0', sm: '0 1 auto' } : undefined,
              }}
            >
              {hit.ref ? (
                <SetupOwnerTag>
                  <TargetHitLabel hit={hit} inline />
                </SetupOwnerTag>
              ) : (
                t('hitShares.unknownHit')
              )}
            </Box>
            <Box
              component="span"
              sx={differ ? { display: 'contents' } : { flexShrink: 0 }}
            >
              <Box component="span" sx={{ flexShrink: 0 }}>
                {t('hitCount', { value: hit.count })}
              </Box>
              {differ && (
                <>
                  {' '}
                  <Box
                    component="span"
                    sx={{
                      color: 'text.secondary',
                      flexShrink: 0,
                      // On phones it has its own line, below the label
                      order: { xs: 1, sm: 0 },
                      flexBasis: { xs: '100%', sm: 'auto' },
                      pl: { xs: 3, sm: 0 },
                    }}
                  >
                    <HitStunned hit={hit} />
                  </Box>
                </>
              )}
            </Box>{' '}
            <Box
              component="strong"
              sx={{ ml: 'auto', flexShrink: 0, textAlign: 'end' }}
            >
              {shares[i]}
            </Box>{' '}
            {base && <HitChange value={values[i]} base={base.values[i]} />}
          </Box>
        ))}
      </Box>
    </Box>
  )
}

/**
 * How much more or less a hit deals than in the other build, as a part of it.
 * That is on the same scale as the change of the total next to it. If the hit
 * deals nothing there, it has no such part, so the change is DMG.
 */
function HitChange({ value, base }: { value: number; base: number }) {
  const gain = value - base
  const change =
    base > 0 || !gain
      ? changeText(value, base)
      : `${gain > 0 ? '+' : ''}${valueString(gain)}`
  return (
    <Box
      component="span"
      sx={{
        flexShrink: 0,
        minWidth: '3.75rem',
        textAlign: 'end',
        color: !change
          ? 'text.secondary'
          : value > base
            ? 'success.light'
            : 'error.light',
      }}
    >
      {change ?? valueString(0, '%')}
    </Box>
  )
}

/**
 * The hits of search results next to those of the target, while both are the
 * same target. The player can still have changed the order of the list.
 * @returns nothing unless they are several, and as many
 */
export function useCurrentHits(
  { hits }: GeneratedBuildList,
  current: boolean
): { hits: SharedHit[]; equipped: number[] | undefined } | undefined {
  const { list, hits: resolved } = useResolvedOptTarget()
  const equipped = useEquippedHitTotals()
  return useMemo(() => {
    if (!current || hits?.length !== list.length) return undefined
    const theirs = countedPlaces(list)
    const places: number[] = []
    countedPlaces(hits).forEach((place, i) => {
      places[place] = theirs[i]
    })
    return {
      hits: hits.map((hit, i) => ({ ...hit, tag: resolved[places[i]].tag })),
      equipped: equipped && places.map((place) => equipped[place]),
    }
  }, [current, hits, list, resolved, equipped])
}

/** Equal lists have the same hits in this order, whatever their own one. */
const countedPlaces = (hits: readonly SearchedHit[]) =>
  countedHits(hits.map((hit, place) => ({ ...hit, place }))).map(
    ({ place }) => place
  )

/** What each hit added to a result in its search. */
export function ResultHits({
  build,
  hits,
  current,
  agent,
  equipped,
  pinned,
}: {
  build: GeneratedBuild
  /** Those that the search was for, if it was for several. */
  hits: readonly SharedHit[] | undefined
  current: boolean
  /** Who deals them, if it isn't the Agent whose target is used now. */
  agent?: CharacterKey | undefined
  /** What they add to the equipped gear, while the results still apply to it. */
  equipped?: readonly number[]
  pinned?: PinnedBuild
}) {
  const { hitValues } = build
  const isPinned = pinned?.build === build
  // The values of a search don't compare with a saved build's.
  const withSaved = pinned && !isPinned && pinned.value === undefined
  const base = pinned
    ? !isPinned &&
      pinned.hitValues && { values: pinned.hitValues, name: pinned.name }
    : equipped && { values: equipped }
  const shares = hits && hitValues && !(withSaved && current) && (
    <HitShares hits={hits} values={hitValues} base={base || undefined} />
  )
  return (
    <>
      {shares && agent ? (
        // Their sheet isn't loaded, and the page's calculator is without them.
        <Suspense fallback={null}>
          <AgentTargetProvider
            agent={{
              check: { key: agent },
              target: { hits },
              calc: undefined,
            }}
          >
            {shares}
          </AgentTargetProvider>
        </Suspense>
      ) : (
        shares
      )}
      {withSaved && (
        <CurrentHits build={build} pinned={pinned} now={!current} />
      )}
    </>
  )
}

type CurrentHitsProps = { build: BuildGear; now?: boolean }

/** What each hit of the target adds to a build, if there are several. */
export function CurrentHits({
  pinned,
  equipped,
  ...props
}: CurrentHitsProps & {
  pinned?: PinnedBuild
  /** Compare with what they add to the equipped gear. */
  equipped?: readonly number[]
}) {
  const { several } = useResolvedOptTarget()
  const resolveForBuild = useTargetDependsOnGear()
  if (!several) return null
  // A new W-Engine loads its sheet first
  return (
    <Suspense fallback={null}>
      {pinned ? (
        <BuildCalc build={pinned.build} resolveForBuild={resolveForBuild}>
          <HitsVsPinned
            {...props}
            resolveForBuild={resolveForBuild}
            name={pinned.name}
          />
        </BuildCalc>
      ) : (
        <BuildCalc build={props.build} resolveForBuild={resolveForBuild}>
          <CalculatedHits
            now={props.now}
            base={equipped && { values: equipped }}
          />
        </BuildCalc>
      )}
    </Suspense>
  )
}

/** The calculator around it has the pinned gear. */
function HitsVsPinned({
  build,
  resolveForBuild,
  name,
  now,
}: CurrentHitsProps & { resolveForBuild: boolean; name: string }) {
  const values = useEquippedHitTotals()
  return (
    <BuildCalc build={build} resolveForBuild={resolveForBuild}>
      <CalculatedHits now={now} base={values && { values, name }} />
    </BuildCalc>
  )
}

function CalculatedHits({ base, now }: { base?: Baseline; now?: boolean }) {
  const { hits } = useResolvedOptTarget()
  const values = useEquippedHitTotals()
  return (
    values && <HitShares hits={hits} values={values} base={base} now={now} />
  )
}
