import PageHome from '@genshin-optimizer/zzz/page-home'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { StrictMode } from 'react'
import { I18nextProvider } from 'react-i18next'
import page_home from '../../../../libs/zzz/localization/assets/locales/en/page_home.json'

it('shares a pending release request and reuses the rendered notes on return', async () => {
  const i18n = createInstance()
  await i18n.init({ lng: 'en', resources: { en: { page_home, ui: {} } } })
  i18n.addResources('en', 'page_home', {
    'patchNotes.loading': 'Fetching notes…',
    'patchNotes.unavailable': 'No release notes available',
  })
  let respond!: (response: Response) => void
  const response = new Promise<Response>((resolve) => {
    respond = resolve
  })
  const fetchNotes = vi
    .fn(() => response)
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
  vi.stubGlobal('fetch', fetchNotes)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })

  const home = (
    <StrictMode>
      <I18nextProvider i18n={i18n}>
        <ThemeProvider theme={theme}>
          <PageHome />
        </ThemeProvider>
      </I18nextProvider>
    </StrictMode>
  )
  const failed = render(home)
  expect(await screen.findByText('No release notes available')).toBeTruthy()
  failed.unmount()
  expect(fetchNotes).toHaveBeenCalledTimes(1)
  const first = render(home)
  expect(screen.getByText('Quick Links')).toBeTruthy()
  expect(screen.getByText('Fetching notes…')).toBeTruthy()
  first.unmount()
  const second = render(home)
  expect(fetchNotes).toHaveBeenCalledTimes(2)
  await act(async () => {
    respond(Response.json({ body: '~~Retired~~' }))
  })
  await act(() => vi.dynamicImportSettled())
  expect((await screen.findByText('Retired')).tagName).toBe('DEL')
  second.unmount()
  render(home)
  expect(await screen.findByText('Retired')).toBeTruthy()
  expect(fetchNotes).toHaveBeenCalledTimes(2)
})
