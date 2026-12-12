import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import Header from './Header'

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    )
    onTestFinished(() => {
      vi.unstubAllGlobals()
    })
  })

  it('renders navigation and the footer before any translation response', () => {
    render(<App />)
    expect(screen.getByRole('banner').textContent).toContain(
      'Zenless Optimizer'
    )
    expect(screen.getByRole('contentinfo').textContent).toContain('HoYoverse')
  })

  it('updates the active database name in the header on rename and reset', async () => {
    const database = new ZzzDatabase(2, createTestDBStorage())
    const i18n = createInstance()
    await i18n.init({ lng: 'en', resources: { en: { ui: {}, header: {} } } })
    render(
      <I18nextProvider i18n={i18n}>
        <ThemeProvider theme={theme}>
          <DatabaseContext.Provider
            value={{ database, databases: [database], setDatabase: () => {} }}
          >
            <MemoryRouter initialEntries={['/settings']}>
              <Header anchor="header" />
            </MemoryRouter>
          </DatabaseContext.Provider>
        </ThemeProvider>
      </I18nextProvider>
    )
    const header = screen.getByRole('banner')
    expect(header.textContent).toContain('Database 2')
    act(() => {
      database.dbMeta.set({ name: 'Renamed' })
    })
    expect(header.textContent).toContain('Renamed')
    act(() => database.clear())
    expect(header.textContent).toContain('Database 2')
  })
})
