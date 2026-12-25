import { CardThemed, ImgIcon, ModalWrapper } from '@genshin-optimizer/common/ui'
import { shallowCompareObj } from '@genshin-optimizer/common/util'
import { FieldDisplayList } from '@genshin-optimizer/game-opt/sheet-ui'
import { rarityDefIcon } from '@genshin-optimizer/zzz/assets/common'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import { type LocationKey, maxLevel } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext, useWengine } from '@genshin-optimizer/zzz/db-ui'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import {
  getWengineStat,
  getWengineStats,
} from '@genshin-optimizer/zzz/stats/wengine'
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
import { type JSX, Suspense, useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'
import { StatDisplay } from '../Character/StatDisplay'
import { GearMoveOutlet, useGearMoves } from '../GearMove'
import { type LevelDraft, LevelSelect, levelSelection } from '../LevelSelect'
import { WengineSelectionModal } from './lazy'
import { PhaseDropdown } from './PhaseDropdown'
import { WengineSubstatDisplay } from './WengineSubstatDisplay'
import {
  WengineName,
  WengineRefineDesc,
  WengineRefineName,
} from './WengineTrans'
import { wengineLevelLabel } from './wengineLevelLabel'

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
  const { moveWengine } = useGearMoves()
  return (
    wengine && (
      <WengineEditorBody
        {...props}
        wengine={wengine}
        saved={wengine}
        wengineDispatch={(changes) => database.wengines.set(wengineId, changes)}
        onMove={(location) => moveWengine(wengineId, location)}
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

/**
 * Returns focus when the dialog around it closes. The dialog's own way would
 * scroll the page to an edited W-Engine that moved to another place in the list.
 */
function ReturnFocus() {
  useEffect(() => {
    // This runs before the dialog takes the focus.
    const previous = document.activeElement
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [])
  return null
}

function WengineEditorBody({
  wengine,
  saved,
  wengineDispatch,
  onMove = (location) => wengineDispatch({ location }),
  onSave,
  footer,
  onClose,
  extraButtons,
  levelDraft,
}: Omit<LiveEditorProps, 'wengineId'> & {
  wengine: ICachedWengine
  saved: ICachedWengine
  wengineDispatch: (changes: Partial<ICachedWengine>) => void
  onMove?: (location: LocationKey) => void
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
      level: wengineLevelLabel(saved),
      phase: saved.phase,
    })
    if (!window.confirm(prompt)) return
    database.wengines.remove(saved.id)
  }

  const [showModal, setShowModal] = useState<boolean>()
  const img = wengineAsset(key, 'icon')
  return (
    <ModalWrapper
      open
      disableRestoreFocus
      onClose={onClose}
      containerProps={{
        maxWidth: 'md',
        role: 'dialog',
        'aria-modal': true,
        'aria-label': id ? t('editor.edit') : t('addWengine'),
      }}
    >
      <CardThemed
        bgt="light"
        sx={
          onSave
            ? {
                display: 'flex',
                flexDirection: 'column',
                maxHeight: 'calc(100dvh - 16px)',
              }
            : undefined
        }
      >
        <ReturnFocus />
        <Suspense fallback={null}>
          {showModal !== undefined && (
            <WengineSelectionModal
              show={showModal}
              onHide={() => setShowModal(false)}
              onSelect={(k) => wengineDispatch({ key: k })}
              // can only swap to a weapon of the same type
              wengineTypeFilter={wengineStat.type}
              phase={phase}
            />
          )}
        </Suspense>
        <CardContent sx={onSave ? { overflowY: 'auto' } : undefined}>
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
                      xs: 4,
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
                        color="inherit"
                        aria-label={t('editor.lock')}
                        aria-pressed={lock}
                        onClick={() => wengineDispatch({ lock: !lock })}
                        sx={{
                          position: 'absolute',
                          right: 0,
                          bottom: 0,
                          zIndex: 2,
                          bgcolor: 'contentDark.main',
                          color: lock ? 'warning.main' : 'common.white',
                          '&:hover': { bgcolor: 'common.black' },
                        }}
                      >
                        {lock ? <Lock /> : <LockOpen />}
                      </IconButton>
                    </Box>
                  </Grid>
                  <Grid
                    size={{
                      xs: 8,
                      sm: 12,
                    }}
                  >
                    <Typography sx={{ lineHeight: { xs: 1.25, sm: 1.5 } }}>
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
                    alignItems: 'flex-start',
                    flexWrap: { xs: 'nowrap', sm: 'wrap' },
                  }}
                >
                  <ButtonGroup
                    sx={{
                      minWidth: 0,
                      '& > button:last-child': { whiteSpace: 'nowrap' },
                    }}
                  >
                    <Button
                      color="info"
                      onClick={() => setShowModal(true)}
                      title={t('editor.change')}
                      sx={{
                        '&&': { color: 'common.black' },
                        overflowWrap: 'anywhere',
                        px: { xs: 1, sm: 2 },
                      }}
                    >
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
                <Typography
                  gutterBottom
                  sx={{
                    bgcolor: 'contentDark.main',
                    p: 1,
                    borderRadius: 1,
                    textWrap: 'pretty',
                  }}
                >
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
          <CardContent sx={{ py: 1, flexShrink: 0 }}>
            {onSave && id && saved.key !== key && (
              <Typography variant="body2" sx={{ mb: 1 }}>
                {t('editor.replace', {
                  previous: t(`wengineNames_gen:${saved.key}`),
                  next: t(`wengineNames_gen:${key}`),
                })}
              </Typography>
            )}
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
                  setLocKey={onMove}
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
        <GearMoveOutlet />
      </CardThemed>
    </ModalWrapper>
  )
}
