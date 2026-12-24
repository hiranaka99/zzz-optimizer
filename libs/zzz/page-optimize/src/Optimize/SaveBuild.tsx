import type { BuildGear, BuildSearch } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useOutdated,
} from '@genshin-optimizer/zzz/db-ui'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Snackbar,
  TextField,
} from '@mui/material'
import { type ReactNode, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** `onSave` says whether it saved the name. It throws if the storage is full. */
export function BuildNameDialog({
  title,
  name: initial,
  onSave,
  onClose,
}: {
  title: string
  name: string
  onSave: (name: string) => boolean
  onClose: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const outdated = useOutdated()
  const titleId = useId()
  const [name, setName] = useState(initial)
  const [failed, setFailed] = useState(false)
  const trimmed = name.trim()
  function save() {
    let saved = false
    try {
      saved = onSave(trimmed)
    } catch {
      // Storage can be full.
    }
    if (saved) onClose()
    else setFailed(true)
  }
  return (
    <Dialog
      open
      aria-labelledby={titleId}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (trimmed) save()
        }}
      >
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            margin="dense"
            label={t('saveBuild.name')}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onFocus={(event) => event.target.select()}
            slotProps={{ htmlInput: { maxLength: 100, autoComplete: 'off' } }}
          />
          {/* The app already shows why an outdated tab doesn't save. */}
          {failed && !outdated && (
            <Alert severity="error">{t('saveBuild.failed')}</Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={!trimmed}>
            {t('saveBuild.save')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

/** A button that saves a build of the current Agent under a name. */
export function SaveBuild({
  gear,
  search,
  suggestion,
  button,
}: {
  gear: BuildGear
  /** The search that found it. */
  search?: BuildSearch
  suggestion: string
  button: (open: () => void) => ReactNode
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const agent = useCharacterContext()!.key
  const [suggested, setSuggested] = useState<string>()
  const [savedAs, setSavedAs] = useState<string>()
  return (
    <>
      {button(() => {
        const used = database.generatedBuildList.savedBuilds(agent)
        setSuggested(
          freeName(
            suggestion,
            used.map(({ name }) => name)
          )
        )
      })}
      {suggested !== undefined && (
        <BuildNameDialog
          title={t('saveBuild.title')}
          name={suggested}
          onClose={() => setSuggested(undefined)}
          onSave={(name) => {
            const saved = database.generatedBuildList.saveBuild({
              agent,
              name,
              gear,
              search,
            })
            if (saved) setSavedAs(name)
            return saved
          }}
        />
      )}
      <Snackbar
        open={savedAs !== undefined}
        autoHideDuration={6000}
        onClose={(_, reason) => reason === 'timeout' && setSavedAs(undefined)}
        message={t('saveBuild.saved', { name: savedAs })}
        slotProps={{ content: { role: 'status' } }}
      />
    </>
  )
}

/** The name, with a number if another build already has it. */
function freeName(name: string, used: string[]) {
  let free = name
  for (let i = 2; used.includes(free); i++) free = `${name} (${i})`
  return free
}
