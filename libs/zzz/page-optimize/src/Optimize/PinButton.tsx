import PushPinIcon from '@mui/icons-material/PushPin'
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined'
import { IconButton, Tooltip } from '@mui/material'
import { useTranslation } from 'react-i18next'

/** Names a build of either list. A rank belongs to one Search. */
export type Pin =
  | { list: 'results'; buildDate: number; index: number }
  | { list: 'saved'; id: string }

export const pinnedButtonId = 'opt-pinned-build'

/** Compares all other builds of both lists with this one, or stops doing so. */
export function PinButton({
  pin,
  name,
  isPinned,
  onPin,
}: {
  pin: Pin
  name: string
  isPinned: boolean
  onPin: (pin: Pin | undefined) => void
}) {
  const { t } = useTranslation('page_optimize')
  return (
    <Tooltip title={t(isPinned ? 'unpinBuild' : 'pinBuild', { name })}>
      <IconButton
        id={isPinned ? pinnedButtonId : undefined}
        aria-pressed={isPinned}
        color={isPinned ? 'success' : 'default'}
        sx={{ width: 44, height: 44 }}
        onClick={() => onPin(isPinned ? undefined : pin)}
      >
        {isPinned ? <PushPinIcon /> : <PushPinOutlinedIcon />}
      </IconButton>
    </Tooltip>
  )
}
