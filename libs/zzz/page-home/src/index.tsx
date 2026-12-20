import { CardThemed } from '@genshin-optimizer/common/ui'
import { registerEnglish } from '@genshin-optimizer/zzz/i18n'
import { ZCard } from '@genshin-optimizer/zzz/ui/card'
import DescriptionIcon from '@mui/icons-material/Description'
import {
  Box,
  CardContent,
  CardHeader,
  Grid,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { lazy, memo, startTransition, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import page_home from '../../localization/assets/locales/en/page_home.json'
import { IntroCard } from './IntroCard'
import QuickLinksCard from './QuickLinksCard'
import TeamCard from './TeamCard'

registerEnglish({ page_home })

declare const __VERSION__: string
const loadMarkdown = () =>
  import('./ReleaseMarkdown.js').then(({ ReleaseMarkdown }) => ({
    default: ReleaseMarkdown,
  }))
const ReleaseMarkdown = lazy(loadMarkdown)

export default memo(function PageHome() {
  const theme = useTheme()
  const lg = useMediaQuery(theme.breakpoints.up('lg'), { noSsr: true })
  if (lg)
    return (
      <Box sx={{ my: 1 }}>
        <Grid container spacing={2}>
          <Grid
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
            size={{
              xs: 12,
              lg: 7,
              xl: 8,
            }}
          >
            <IntroCard />
            <ZCard>
              <PatchNotesCard />
            </ZCard>
          </Grid>
          <Grid
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
            size={{
              xs: 12,
              lg: 5,
              xl: 4,
            }}
          >
            <QuickLinksCard />
            <TeamCard />
          </Grid>
        </Grid>
      </Box>
    )
  // separate layout for vertical
  else
    return (
      <Box
        sx={{
          my: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <IntroCard />
        <QuickLinksCard />
        <TeamCard />
        <PatchNotesCard />
      </Box>
    )
})

let notesRequest: Promise<string> | undefined

async function fetchNotes(): Promise<string> {
  // Release tags are `v` plus the app version, as RELEASING.md describes.
  const response = await fetch(
    `${process.env['NX_URL_GITHUB_API_GO_RELEASES']}v${__VERSION__}`
  )
  if (!response.ok) throw new Error(response.statusText)
  const release = await response.json()
  return release.body ?? ''
}

function PatchNotesCard() {
  const { t } = useTranslation('page_home')
  const [text, setText] = useState<string | null>()
  useEffect(() => {
    let active = true
    notesRequest ??= Promise.all([fetchNotes(), loadMarkdown()]).then(
      ([body]) => body
    )
    notesRequest.then(
      (body) => {
        // Keep the mounted loading message until the markdown chunk is ready.
        if (active) startTransition(() => setText(body))
      },
      () => {
        notesRequest = undefined // Retry on a subsequent visit.
        if (active) setText(null)
      }
    )
    return () => {
      active = false
    }
  }, [])

  return (
    <CardThemed>
      <CardHeader
        title={
          <Typography variant="h5">
            {t('quickLinksCard.buttons.patchNotes.title')}
          </Typography>
        }
        avatar={<DescriptionIcon fontSize="large" />}
        sx={{ padding: '16px 16px 0 16px' }}
      />
      <CardContent>
        {text === undefined && t('patchNotes.loading')}
        {text === null && t('patchNotes.unavailable')}
        {text && <ReleaseMarkdown text={text} />}
      </CardContent>
    </CardThemed>
  )
}
