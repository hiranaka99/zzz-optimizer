import '@fontsource-variable/inter'
import { isDev } from '@genshin-optimizer/common/util'
import React, { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import App from './app/App'

function Analytics() {
  useEffect(() => {
    const trackingId = process.env.NX_GA_TRACKINGID
    if (!trackingId) return
    const initialize = () => {
      import('react-ga4')
        .then(({ default: ReactGA }) =>
          ReactGA.initialize(trackingId, { testMode: isDev })
        )
        .catch((error) => console.warn('Analytics unavailable', error))
    }
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(initialize, { timeout: 2000 })
      return () => cancelIdleCallback(id)
    }
    const id = setTimeout(initialize, 0)
    return () => clearTimeout(id)
  }, [])
  return null
}

const root = createRoot(document.getElementById('root') as HTMLElement)
root.render(
  <React.StrictMode>
    <App />
    <Analytics />
  </React.StrictMode>
)
