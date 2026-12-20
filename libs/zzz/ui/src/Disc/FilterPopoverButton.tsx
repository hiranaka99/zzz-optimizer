import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Button, Popover } from '@mui/material'
import { type ReactNode, useState } from 'react'
import { CountBadge } from '../Components/CommandBar'

/**
 * An outlined pill button that opens a popover holding one filter control.
 * `activeCount` shows how many values the filter currently has selected.
 */
export function FilterPopoverButton({
  label,
  activeCount = 0,
  width = 380,
  children,
}: {
  label: ReactNode
  activeCount?: number
  width?: number
  children: ReactNode
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color={activeCount ? 'primary' : 'secondary'}
        onClick={(e) => setAnchor(e.currentTarget)}
        endIcon={<ExpandMoreIcon />}
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        sx={{
          borderRadius: 999,
          whiteSpace: 'nowrap',
          bgcolor: activeCount ? 'rgba(30, 120, 200, 0.12)' : undefined,
        }}
      >
        {label}
        {!!activeCount && <CountBadge count={activeCount} />}
      </Button>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.5,
              p: 1.5,
              width,
              maxWidth: 'calc(100vw - 16px)',
              bgcolor: 'contentNormal.main',
              backgroundImage: 'none',
            },
          },
        }}
      >
        {children}
      </Popover>
    </>
  )
}
