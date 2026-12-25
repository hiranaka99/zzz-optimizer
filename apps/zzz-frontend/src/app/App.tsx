import { ScrollTop } from '@genshin-optimizer/common/ui'
import { isOutdated } from '@genshin-optimizer/zzz/db'
import {
  DatabaseProvider,
  LiveImportProvider,
  useDatabaseContext,
  useInventoryLocked,
  useOutdated,
} from '@genshin-optimizer/zzz/db-ui'
import '@genshin-optimizer/zzz/i18n' // import to load translations
import { theme } from '@genshin-optimizer/zzz/theme'
import { NotFound } from '@genshin-optimizer/zzz/ui/not-found'
import Refresh from '@mui/icons-material/Refresh'
import {
  Alert,
  Box,
  Button,
  Container,
  CssBaseline,
  Skeleton,
  StyledEngineProvider,
  ThemeProvider,
  useMediaQuery,
} from '@mui/material'
import { type ReactNode, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import '../styles.scss'
import { CharactersRoute } from './CharactersRoute'
import { ErrorBoundary } from './ErrorBoundary'
import { ErrorMessage } from './ErrorMessage'
import Footer from './Footer'
import Header from './Header'
import { OutdatedMessage } from './OutdatedMessage'
import { PageTitle } from './PageTitle'
import { isLoadError, lazyPage, pageOf, renewFailedPages } from './pages'
import { pageMissing } from './reload'

const PageHome = lazyPage('/')
const PageDiscs = lazyPage('/discs')
const PageOptimize = lazyPage('/optimize')
const PageWengines = lazyPage('/wengines')
const PageSettings = lazyPage('/settings')

if (process.env.NODE_ENV === 'development')
  void import('@genshin-optimizer/pando/engine').then(({ setDebugMode }) =>
    setDebugMode(true)
  )

export default function App() {
  return (
    <StyledEngineProvider injectFirst>
      {/* https://mui.com/guides/interoperability/#css-injection-order-2 */}
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        {/* The inner one still has the database for the download. */}
        <WindowErrorBoundary>
          <VersionCheck>
            <DatabaseProvider>
              <WindowErrorBoundary>
                <LiveImportProvider>
                  <HashRouter basename="/">
                    <PageTitle />
                    <Content />
                    <PageScrollTop />
                  </HashRouter>
                </LiveImportProvider>
              </WindowErrorBoundary>
              {/* Out here an error in the app can't take it away. */}
              <OutdatedMessage />
            </DatabaseProvider>
          </VersionCheck>
        </WindowErrorBoundary>
      </ThemeProvider>
    </StyledEngineProvider>
  )
}

/**
 * Opens nothing if a newer version of the app has saved the data. If that only
 * happens later, this tab keeps the inventory it has already opened.
 */
function VersionCheck({ children }: { children: ReactNode }) {
  const [outdated] = useState(isOutdated)
  return outdated ? <WindowMessage /> : children
}

/** For errors that the page boundary, inside the app frame, can't catch. */
function WindowErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary fallback={(error) => <WindowMessage error={error} />}>
      {children}
    </ErrorBoundary>
  )
}

function WindowMessage({ error }: { error?: unknown }) {
  return (
    <Box
      sx={{
        display: 'grid',
        placeItems: 'center',
        minHeight: '100vh',
        p: 2,
      }}
    >
      <ErrorMessage error={error} />
    </Box>
  )
}

/**
 * The optimizer keeps its tabs and search button on screen, and on a phone the
 * floating button would cover the results.
 */
function PageScrollTop() {
  const { pathname } = useLocation()
  const isPhone = useMediaQuery(theme.breakpoints.down('sm'))
  return isPhone && pageOf(pathname) === '/optimize' ? null : <ScrollTop />
}

function InventoryNotice() {
  const { t } = useTranslation('ui')
  return (
    <Alert severity="info" sx={{ mb: 1 }}>
      {t('liveImport.lockedInventory')}
    </Alert>
  )
}

function UnknownGearNotice() {
  const { t, i18n } = useTranslation('ui')
  const { database } = useDatabaseContext()
  const outdated = useOutdated()
  if (outdated) return null
  const { discs, wengines, characters } = database.skippedUnknown
  const total = discs + wengines + characters
  if (!total) return null
  const parts: string[] = []
  if (discs) parts.push(t('unknownGear.discs', { count: discs }))
  if (wengines) parts.push(t('unknownGear.wengines', { count: wengines }))
  if (characters) parts.push(t('unknownGear.characters', { count: characters }))
  const items = new Intl.ListFormat(i18n.resolvedLanguage).format(parts)
  return (
    <Alert
      severity="warning"
      sx={{ mb: 1 }}
      action={
        <Button startIcon={<Refresh />} onClick={() => location.reload()}>
          {t('error.reload')}
        </Button>
      }
    >
      {t('unknownGear.notice', { count: total, items })}
    </Alert>
  )
}

function Content() {
  const { t } = useTranslation('ui')
  const { database } = useDatabaseContext()
  const slot = database.dbIndex
  const locked = useInventoryLocked()
  const location = useLocation()
  const { pathname } = location
  const loading = (
    <Skeleton
      role="progressbar"
      aria-label={t('pageTitle')}
      variant="rectangular"
      width="100%"
      height="65vh"
    />
  )
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        position: 'relative',
      }}
    >
      <Header anchor="back-to-top-anchor" />
      {/* Main content */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start',
        }}
      >
        {/* Content */}
        <Container maxWidth={false} sx={{ px: { xs: 0.5, sm: 1, md: 3 } }}>
          <ErrorBoundary
            resetKeys={[location, database]}
            recover={(error, dialogOpen) => {
              renewFailedPages()
              return (
                isLoadError(error) && pageMissing(pageOf(pathname), dialogOpen)
              )
            }}
            pending={loading}
            fallback={(error) => <ErrorMessage error={error} />}
          >
            <Suspense fallback={loading}>
              <UnknownGearNotice />
              {locked && pathname !== '/settings' && pathname !== '/' && (
                <InventoryNotice />
              )}
              <Routes>
                <Route index element={<PageHome key={slot} />} />
                <Route
                  caseSensitive
                  path="/discs"
                  element={<PageDiscs key={slot} />}
                />
                {/* Decides itself what a switch of the database changes. */}
                <Route
                  caseSensitive
                  path="/optimize/*"
                  element={<PageOptimize />}
                />
                <Route
                  caseSensitive
                  path="/characters/*"
                  element={<CharactersRoute key={slot} />}
                />
                <Route
                  caseSensitive
                  path="/wengines"
                  element={<PageWengines key={slot} />}
                />
                <Route
                  caseSensitive
                  path="/settings"
                  element={<PageSettings key={slot} />}
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </Container>
      </Box>

      {/* make sure footer is always at bottom */}
      <Box
        sx={{
          flexGrow: 1,
        }}
      />

      <Footer />
    </Box>
  )
}
