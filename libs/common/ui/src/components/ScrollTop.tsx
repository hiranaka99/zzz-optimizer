import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp'
import { Box, Fab, useScrollTrigger, Zoom } from '@mui/material'

export const scrollTopAnchorId = 'back-to-top-anchor'

export function ScrollTop() {
  const trigger = useScrollTrigger({
    target: window,
    disableHysteresis: true,
    threshold: 100,
  })

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    event.currentTarget.ownerDocument
      .getElementById(scrollTopAnchorId)
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
  }

  return (
    <Zoom in={trigger}>
      <Box
        onClick={handleClick}
        role="presentation"
        sx={{ position: 'fixed', bottom: 100, right: 16 }}
      >
        <Fab color="secondary" size="small" aria-label="scroll back to top">
          <KeyboardArrowUpIcon />
        </Fab>
      </Box>
    </Zoom>
  )
}
