import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import type { ButtonProps } from '@mui/material'
import {
  Button,
  ClickAwayListener,
  Grow,
  MenuList,
  Paper,
  Popper,
  Skeleton,
} from '@mui/material'
import { Suspense, useCallback, useId, useState } from 'react'

export type DropdownButtonProps = Omit<ButtonProps, 'title' | 'children'> & {
  title: React.ReactNode
  id?: string
  focusMenu?: boolean
  children: React.ReactNode | (() => React.ReactNode)
}
export function DropdownButton({
  title,
  children,
  id,
  focusMenu = false,
  ...props
}: DropdownButtonProps) {
  const instanceId = useId()
  const triggerId = id ?? instanceId
  const menuId = `${instanceId}-menu`
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const open = Boolean(anchorEl)
  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) =>
      setAnchorEl(event.currentTarget),
    [setAnchorEl]
  )
  const handleClose = useCallback(() => setAnchorEl(null), [setAnchorEl])
  function closeAndRestoreFocus() {
    handleClose()
    if (focusMenu) anchorEl?.focus()
  }

  return (
    <Suspense
      fallback={
        <Button endIcon={<KeyboardArrowDownIcon />} {...props}>
          <Skeleton width={50} />
        </Button>
      }
    >
      <Button
        {...props}
        id={triggerId}
        aria-controls={open ? menuId : undefined}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={handleClick}
        endIcon={<KeyboardArrowDownIcon />}
      >
        {title}
      </Button>
      {open && (
        <Popper
          role="presentation"
          anchorEl={anchorEl}
          open={open}
          placement="bottom-start"
          transition
          onClick={closeAndRestoreFocus}
          sx={{ zIndex: 1500 }} // Appear above modals
        >
          {({ TransitionProps, placement }) => (
            <Grow
              {...TransitionProps}
              style={{
                transformOrigin:
                  placement === 'bottom-start' ? 'left top' : 'left bottom',
              }}
            >
              {/* Replicating previous menu paper */}
              <Paper
                sx={{
                  maxHeight: '50vh',
                  backgroundImage:
                    'linear-gradient(rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.12))',
                  boxShadow:
                    'rgb(0 0 0 / 20%) 0px 5px 5px -3px, rgb(0 0 0 / 14%) 0px 8px 10px 1px, rgb(0 0 0 / 12%) 0px 3px 14px 2px',
                  paddingTop: '1px',
                  paddingBottom: '1px',
                  overflow: 'auto',
                }}
              >
                <ClickAwayListener onClickAway={handleClose}>
                  <div>
                    {' '}
                    {/* div needed for ClickAwayListener to function */}
                    {/* set Skeleton to be really high so the taller dropdowns can still be placed properly... */}
                    <Suspense
                      fallback={<Skeleton width="100%" height="1000" />}
                    >
                      <MenuList
                        id={menuId}
                        aria-labelledby={triggerId}
                        autoFocus={focusMenu}
                        autoFocusItem={focusMenu}
                        onKeyDown={(event) => {
                          if (
                            !focusMenu ||
                            !['Escape', 'Tab'].includes(event.key)
                          )
                            return
                          event.stopPropagation()
                          closeAndRestoreFocus()
                        }}
                      >
                        {typeof children === 'function' ? children() : children}
                      </MenuList>
                    </Suspense>
                  </div>
                </ClickAwayListener>
              </Paper>
            </Grow>
          )}
        </Popper>
      )}
    </Suspense>
  )
}
