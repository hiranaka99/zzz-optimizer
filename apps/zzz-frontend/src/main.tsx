import '@fontsource-variable/inter'
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './app/App'
import { prefetchRoute } from './app/pages'

prefetchRoute(location.hash.slice(1))
const root = createRoot(document.getElementById('root') as HTMLElement)
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
