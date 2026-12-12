import { useBoolState } from '@genshin-optimizer/common/react-util'
import { CardThemed, ImgIcon, ModalWrapper } from '@genshin-optimizer/common/ui'
import { shallowCompareObj } from '@genshin-optimizer/common/util'
import { FieldDisplayList } from '@genshin-optimizer/game-opt/sheet-ui'
import { rarityDefIcon } from '@genshin-optimizer/zzz/assets/common'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import { maxLevel } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext, useWengine } from '@genshin-optimizer/zzz/db-ui'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import { getWengineStat, getWengineStats } from '@genshin-optimizer/zzz/stats'
import CloseIcon from '@mui/icons-material/Close'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import Lock from '@mui/icons-material/Lock'
import LockOpen from '@mui/icons-material/LockOpen'
import {
  Box,
  Button,
  ButtonGroup,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  IconButton,
  Typography,
} from '@mui/material'
import { type JSX, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'
import { StatDisplay } from '../Character/StatDisplay'
import { type LevelDraft, LevelSelect, levelSelection } from '../LevelSelect'
import { PhaseDropdown } from './PhaseDropdown'
import { WengineSelectionModal } from './WengineSelectionModal'
import { WengineSubstatDisplay } from './WengineSubstatDisplay'
import {
  WengineName,
  WengineRefineDesc,
  WengineRefineName,
} from './WengineTrans'

type LiveEditorProps = {
  wengineId: string
  footer?: boolean
  onClose?: () => void
  extraButtons?: JSX.Element
}
type DraftEditorProps = {
  initial: ICachedWengine
  onSave: (draft: ICachedWengine) => void
  onClose: () => void
}

export function WengineEditor(props: LiveEditorProps | DraftEditorProps) {
  if ('initial' in props) return <DraftEditor {...props} />
  return props.wengineId ? <LiveEditor {...props} /> : null
}

function LiveEditor({ wengineId, ...props }: LiveEditorProps) {
  const { database } = useDatabaseContext()
  const wengine = useWengine(wengineId)
  return (
    wengine && (
      <WengineEditorBody
        {...props}
        wengine={wengine}
        saved={wengine}
        wengineDispatch={(changes) => database.wengines.set(wengineId, changes)}
      />
    )
  )
}

function DraftEditor({ initial, onSave, onClose }: DraftEditorProps) {
  const { t } = useTranslation('page_wengine')
  const [selected, setSelected] = useState(initial)
  const [levelText, setLevelText] = useState(String(initial.level))
  const level = Number(levelText)
  const valid = Number.isInteger(level) && level >= 1 && level <= maxLevel
  // Keep the explicit promotion at a shared boundary unless the level changes.
  const draft =
    valid && level !== selected.level
      ? { ...selected, level, modification: levelSelection(level).milestone }
      : selected
  const dismiss = () => {
    const dirty = !valid || !shallowCompareObj(draft, initial)
    if (!dirty || window.confirm(t('editor.discard'))) onClose()
  }
  return (
    <WengineEditorBody
      footer
      levelDraft={{
        value: levelText,
        onChange: setLevelText,
        error: valid ? undefined : t('editor.invalidLevel', { maxLevel }),
      }}
      saved={initial}
      wengine={draft}
      wengineDispatch={(changes) => {
        if (changes.level !== undefined) setLevelText(String(changes.level))
        setSelected((prev) => ({ ...prev, ...changes }))
      }}
      onSave={() => onSave(draft)}
      onClose={dismiss}
    />
  )
}

function WengineEditorBody({
  wengine,
  saved,
  wengineDispatch,
  onSave,
  footer,
  onClose,
  extraButtons,
  levelDraft,
}: Omit<LiveEditorProps, 'wengineId'> & {
  wengine: ICachedWengine
  saved: ICachedWengine
  wengineDispatch: (changes: Partial<ICachedWengine>) => void
  onSave?: () => void
  levelDraft?: LevelDraft
}) {
  const { t } = useTranslation(['page_wengine', 'wengineNames_gen'])
  const { database } = useDatabaseContext()
  const { key, level, phase, modification, lock, location, id } = wengine
  const wengineStat = getWengineStat(key)
  const wengineStats = getWengineStats(key, level, phase, modification)
  const deleteHintId = useId()
  const protectedCopy = saved.lock || !!saved.location
  const showDeleteHint = !!onSave && !!saved.id && protectedCopy
  const deleteWengine = () => {
    if (!saved.id || protectedCopy) return
    const prompt = t('editor.confirmDelete', {
      name: t(`wengineNames_gen:${saved.key}`),
      level: saved.level,
      phase: saved.phase,
    })
    if (!window.confirm(prompt)) return
    database.wengines.remove(saved.id)
    database.displayWengine.set({ editWengineId: '' })
  }

  const [showModal, onShowModal, onHideModal] = useBoolState()
  const img = wengineAsset(key, 'icon')
  return (
    <ModalWrapper
      open
      onClose={onClose}
      containerProps={{
        maxWidth: 'md',
        role: 'dialog',
        'aria-modal': true,
        'aria-label': id ? t('editor.edit') : t('addWengine'),
      }}
    >
      <CardThemed bgt="light">
        <WengineSelectionModal
          show={showModal}
          onHide={onHideModal}
          onSelect={(k) => wengineDispatch({ key: k })}
          // can only swap to a weapon of the same type
          wengineTypeFilter={wengineStat.type}
          phase={phase}
        />
        <CardContent>
          {wengineStat && (
            <Grid container spacing={1.5}>
              {/* Left column */}
              <Grid
                size={{
                  xs: 12,
                  sm: 3,
                }}
              >
                <Grid container spacing={1.5}>
                  <Grid
                    size={{
                      xs: 6,
                      sm: 12,
                    }}
                  >
                    <Box sx={{ position: 'relative', display: 'flex' }}>
                      <Box
                        component="img"
                        loading="lazy"
                        decoding="async"
                        src={img}
                        alt=""
                        className={`grad-${wengineStat.rarity}star`}
                        sx={{
                          maxWidth: 256,
                          aspectRatio: '1',
                          width: '100%',
                          height: 'auto',
                          borderRadius: 1,
                        }}
                      />
                      <IconButton
                        color="primary"
                        aria-label={t('editor.lock')}
                        aria-pressed={lock}
                        onClick={() => wengineDispatch({ lock: !lock })}
                        sx={{
                          position: 'absolute',
                          right: 0,
                          bottom: 0,
                          zIndex: 2,
                        }}
                      >
                        {lock ? <Lock /> : <LockOpen />}
                      </IconButton>
                    </Box>
                  </Grid>
                  <Grid
                    size={{
                      xs: 6,
                      sm: 12,
                    }}
                  >
                    <Typography>
                      <small>
                        <Translate ns={`wengine_${key}_gen`} key18="desc3" />
                      </small>
                    </Typography>
                  </Grid>
                </Grid>
              </Grid>
              {/* right column */}
              <Grid
                sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
                size={{
                  xs: 12,
                  sm: 9,
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    gap: 1,
                    flexWrap: 'wrap',
                  }}
                >
                  <ButtonGroup>
                    <Button color="info" onClick={onShowModal}>
                      <WengineName wKey={key} />
                    </Button>
                    <PhaseDropdown
                      phase={phase}
                      setPhase={(r) => wengineDispatch({ phase: r })}
                    />
                    {extraButtons}
                  </ButtonGroup>
                  {onClose && (
                    <IconButton
                      aria-label={t('editor.close')}
                      onClick={onClose}
                      sx={{ marginLeft: 'auto' }}
                    >
                      <CloseIcon />
                    </IconButton>
                  )}
                </Box>
                <Box
                  sx={{
                    display: 'flex',
                    gap: 1,
                    flexWrap: 'wrap',
                  }}
                >
                  <LevelSelect
                    draft={levelDraft}
                    level={level}
                    milestone={modification}
                    setBoth={({ level, milestone }) =>
                      wengineDispatch({ level, modification: milestone })
                    }
                  />
                </Box>
                <ImgIcon size={1.5} src={rarityDefIcon(wengineStat.rarity)} />
                <Typography variant="subtitle1">
                  <strong>
                    <WengineRefineName wKey={key} />
                  </strong>
                </Typography>
                <Typography gutterBottom>
                  <WengineRefineDesc phase={phase} wKey={key} />
                </Typography>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                  }}
                >
                  <CardThemed>
                    <CardHeader
                      title={t('editor.mainStats')}
                      slotProps={{
                        title: { variant: 'subtitle2' },
                      }}
                    />
                    <Divider />
                    <FieldDisplayList sx={{ padding: '8px' }}>
                      {/* Might Need to replace this with NodeFieldDisplay from GO */}
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          flexGrow: 1,
                          fontWeight: 'bold',
                        }}
                      >
                        <Typography
                          variant="subtitle1"
                          noWrap
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            flexGrow: 1,
                            fontWeight: 'bold',
                          }}
                        >
                          <StatDisplay statKey={wengineStat['base_statkey']} />
                        </Typography>
                        <Typography
                          variant="subtitle1"
                          sx={{ fontWeight: 'bold' }}
                        >
                          {wengineStats[wengineStat.base_statkey].toFixed()}
                        </Typography>
                      </Box>

                      <WengineSubstatDisplay
                        showStatName
                        substatKey={wengineStat.second_statkey}
                        substatValue={wengineStats[wengineStat.second_statkey]}
                      />
                    </FieldDisplayList>
                  </CardThemed>
                </Box>
              </Grid>
            </Grid>
          )}
        </CardContent>
        {footer && (
          <CardContent sx={{ py: 1 }}>
            <Grid container spacing={1} sx={{ alignItems: 'center' }}>
              <Grid
                sx={{
                  flex: '1 1 200px',
                  minWidth: 0,
                }}
              >
                <LocationAutocomplete
                  wengineId={onSave ? id : undefined}
                  aria-label={t('editor.owner')}
                  locKey={location}
                  setLocKey={(location) => wengineDispatch({ location })}
                />
              </Grid>
              {id && (
                <Grid>
                  <Button
                    aria-label={t('editor.delete')}
                    aria-describedby={showDeleteHint ? deleteHintId : undefined}
                    color="error"
                    size="small"
                    onClick={deleteWengine}
                    disabled={protectedCopy}
                  >
                    <DeleteForeverIcon />
                  </Button>
                </Grid>
              )}
              {onSave && (
                <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
                  <Button color="inherit" variant="text" onClick={onClose}>
                    {t('editor.cancel')}
                  </Button>
                  <Button onClick={onSave} disabled={!!levelDraft?.error}>
                    {id ? t('editor.save') : t('addWengine')}
                  </Button>
                </Box>
              )}
            </Grid>
            {showDeleteHint && (
              <Typography id={deleteHintId} variant="body2" sx={{ mt: 1 }}>
                {saved.lock && saved.location
                  ? t('editor.deleteLockedEquipped')
                  : saved.lock
                    ? t('editor.deleteLocked')
                    : t('editor.deleteEquipped')}
              </Typography>
            )}
          </CardContent>
        )}
      </CardThemed>
    </ModalWrapper>
  )
}
