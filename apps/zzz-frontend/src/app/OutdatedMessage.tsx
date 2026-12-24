import { useOutdated } from '@genshin-optimizer/zzz/db-ui'
import Refresh from '@mui/icons-material/Refresh'
import { Alert, Button, useTheme } from '@mui/material'
import { useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

/**
 * Tells the player why this tab stopped saving, until they reload it. Sticks to
 * the bottom of the window, since the header and command bar stick to the top.
 */
export function OutdatedMessage() {
  return useOutdated() ? <Message /> : null
}

function Message() {
  const { t } = useTranslation('ui')
  // Above dialogs, menus and tooltips.
  const zIndex = useTheme().zIndex.tooltip + 1
  const [layer] = useState(() => document.createElement('div'))
  useLayoutEffect(() => {
    Object.assign(layer.style, { position: 'sticky', bottom: '0', zIndex })
    document.body.append(layer)
    // An open dialog hides everything else in the body from screen readers.
    const observer = new MutationObserver(() => {
      if (layer.ariaHidden) layer.removeAttribute('aria-hidden')
    })
    observer.observe(layer, { attributeFilter: ['aria-hidden'] })
    return () => {
      observer.disconnect()
      layer.remove()
    }
  }, [layer, zIndex])
  return createPortal(
    <Alert
      severity="warning"
      square
      action={
        <Button startIcon={<Refresh />} onClick={() => location.reload()}>
          {t('error.reload')}
        </Button>
      }
    >
      {t('error.outdatedTab')}
    </Alert>,
    layer
  )
}
