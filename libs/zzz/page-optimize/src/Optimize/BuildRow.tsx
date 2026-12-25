import { CardThemed } from '@genshin-optimizer/common/ui'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Box, CardContent, IconButton, Stack, Typography } from '@mui/material'
import { type ReactNode, Suspense, useCallback, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BuildSummary, type BuildSummaryProps } from './BuildSummary'
import { GeneratedBuildDetails } from './GeneratedBuildDetails'

/** One build in a list, for search results and saved builds alike. */
export function BuildRow({
  name,
  hits,
  actions,
  ...summary
}: BuildSummaryProps & {
  /** The title as it reads within a sentence, such as "build 1". */
  name: string
  /** What each hit of the target adds, if there are several. */
  hits: ReactNode
  actions: ReactNode
}) {
  const { build, title, pinned } = summary
  const { t } = useTranslation('page_optimize')
  const detailsId = useId()
  const [expanded, setExpanded] = useState(false)
  const toggleExpanded = useCallback(() => setExpanded((v) => !v), [])
  return (
    <CardThemed>
      <CardContent>
        <Stack spacing={1}>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
              gap: 1,
              alignItems: 'center',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                flex: '1 1 16rem',
                minWidth: 0,
                // Next to the title, not halfway down a tall row on phones
                alignItems: { xs: 'flex-start', md: 'center' },
                gap: 0.5,
              }}
            >
              <IconButton
                size="small"
                aria-label={t(expanded ? 'collapseBuild' : 'expandBuild', {
                  name,
                })}
                aria-expanded={expanded}
                aria-controls={expanded ? detailsId : undefined}
                sx={{ width: 44, height: 44, flexShrink: 0 }}
                onClick={toggleExpanded}
              >
                {expanded ? (
                  <ExpandLessIcon fontSize="small" />
                ) : (
                  <ExpandMoreIcon fontSize="small" />
                )}
              </IconButton>
              <BuildSummary {...summary} />
            </Box>
            {hits}
            {actions}
          </Box>
          {expanded && (
            <Box
              component="section"
              id={detailsId}
              aria-label={t('buildDetails', { title })}
            >
              <Suspense
                fallback={
                  <Typography role="status">
                    {t('loadingBuild', { name })}
                  </Typography>
                }
              >
                <GeneratedBuildDetails
                  build={build}
                  title={title}
                  name={name}
                  pinned={pinned?.build === build ? undefined : pinned}
                />
              </Suspense>
            </Box>
          )}
        </Stack>
      </CardContent>
    </CardThemed>
  )
}
