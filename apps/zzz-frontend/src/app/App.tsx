import { ScrollTop } from '@genshin-optimizer/common/ui'
import { isDev } from '@genshin-optimizer/common/util'
import { setDebugMode } from '@genshin-optimizer/pando/engine'
import {
  DatabaseProvider,
  LiveImportProvider,
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import '@genshin-optimizer/zzz/i18n' // import to load translations
import { theme } from '@genshin-optimizer/zzz/theme'
import {
  Alert,
  Box,
  Container,
  CssBaseline,
  Skeleton,
  StyledEngineProvider,
  ThemeProvider,
} from '@mui/material'
import type { ComponentType } from 'react'
import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import '../styles.scss'
import { CharactersRoute } from './CharactersRoute'
import Footer from './Footer'
import Header from './Header'

const PageHome = lazy(
  () =>
    import('@genshin-optimizer/zzz/page-home') as unknown as Promise<{
      default: ComponentType
    }>
)
const PageDiscs = lazy(
  () =>
    import('@genshin-optimizer/zzz/page-discs') as unknown as Promise<{
      default: ComponentType<any>
    }>
)
const PageOptimize = lazy(
  () =>
    import('@genshin-optimizer/zzz/page-optimize') as unknown as Promise<{
      default: ComponentType<any>
    }>
)
const PageWengines = lazy(
  () =>
    import('@genshin-optimizer/zzz/page-wengines') as unknown as Promise<{
      default: ComponentType<any>
    }>
)
const PageSettings = lazy(
  () =>
    import('@genshin-optimizer/zzz/page-settings') as unknown as Promise<{
      default: ComponentType<any>
    }>
)

// Enable debug mode for Pando calcs
setDebugMode(isDev)

export default function App() {
  return (
    <StyledEngineProvider injectFirst>
      {/* https://mui.com/guides/interoperability/#css-injection-order-2 */}
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        <DatabaseProvider>
          <LiveImportProvider>
            <HashRouter basename="/">
              <Content />
              <ScrollTop />
            </HashRouter>
          </LiveImportProvider>
        </DatabaseProvider>
      </ThemeProvider>
    </StyledEngineProvider>
  )
}

function InventoryNotice() {
  const { t } = useTranslation('page_settings')
  return (
    <Alert severity="info" sx={{ mb: 1 }}>
      {t('liveImport.lockedInventory')}
    </Alert>
  )
}

function Content() {
  const { database } = useDatabaseContext()
  const locked = useInventoryLocked()
  const { pathname } = useLocation()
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
          <Suspense
            fallback={
              <Skeleton
                variant="rectangular"
                sx={{ width: '100%', height: '100%' }}
              />
            }
          >
            {locked && pathname !== '/settings' && pathname !== '/' && (
              <InventoryNotice />
            )}
            <Routes key={database.dbIndex}>
              <Route index element={<PageHome />} />
              <Route path="/discs" element={<PageDiscs />} />
              <Route path="/optimize" element={<PageOptimize />} />
              <Route path="/characters/*" element={<CharactersRoute />} />
              <Route path="/wengines" element={<PageWengines />} />
              <Route path="/settings" element={<PageSettings />} />
            </Routes>
          </Suspense>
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
