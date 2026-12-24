import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  useDatabaseContext,
  useSavedBuilds,
} from '@genshin-optimizer/zzz/db-ui'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

export function DeleteCharacterButton({
  characterKey,
  disabled,
}: {
  characterKey: CharacterKey
  disabled?: boolean
}) {
  const { t } = useTranslation(['page_characters', 'charNames_gen'])
  const { database } = useDatabaseContext()
  const savedBuilds = useSavedBuilds(characterKey).length
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const descriptionId = useId()
  const cancel = () => setOpen(false)

  return (
    <>
      <Button
        disabled={disabled}
        variant="text"
        color="error"
        onClick={() => setOpen(true)}
        startIcon={<DeleteForeverIcon sx={{ color: 'error.light' }} />}
        sx={{ minHeight: 44, color: 'text.secondary' }}
      >
        {t('characterEditor.delete')}
      </Button>
      <Dialog
        open={open}
        onClose={cancel}
        role="alertdialog"
        aria-describedby={descriptionId}
        maxWidth="xs"
      >
        <DialogTitle>
          {t('characterEditor.deleteTitle', {
            name: t(characterKey, { ns: 'charNames_gen' }),
          })}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id={descriptionId}>
            {t('characterEditor.deleteDescription')}
            {!!savedBuilds &&
              ` ${t('characterEditor.deleteSavedBuilds', { count: savedBuilds })}`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button autoFocus onClick={cancel}>
            {t('characterEditor.cancel')}
          </Button>
          <Button
            size="small"
            variant="contained"
            color="error"
            startIcon={<DeleteForeverIcon />}
            sx={{ minHeight: { xs: 44, md: 32 } }}
            onClick={() => {
              database.chars.remove(characterKey)
              navigate('/characters', {
                replace: true,
                state: { focusAddCharacter: true },
              })
            }}
          >
            {t('characterEditor.confirmDelete')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
