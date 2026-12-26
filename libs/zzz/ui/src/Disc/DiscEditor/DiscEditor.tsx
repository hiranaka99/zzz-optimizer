import { CardThemed, ModalWrapper, usePrev } from '@genshin-optimizer/common/ui'
import {
  getUnitStr,
  range,
  statKeyToFixed,
  toPercent,
} from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  discMaxLevel,
  discSlotToMainStatKeys,
  getDiscMainStatVal,
} from '@genshin-optimizer/zzz/consts'
import {
  type ICachedDisc,
  validateDiscBasedOnRarity,
} from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import type { IDisc, ISubstat } from '@genshin-optimizer/zzz/schema'
import AddIcon from '@mui/icons-material/Add'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import CloseIcon from '@mui/icons-material/Close'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import RefreshIcon from '@mui/icons-material/Refresh'
import ReplayIcon from '@mui/icons-material/Replay'
import SaveIcon from '@mui/icons-material/Save'
import UpdateIcon from '@mui/icons-material/Update'
import {
  Alert,
  Box,
  Button,
  CardContent,
  CardHeader,
  darken,
  Grid,
  IconButton,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import type { ChangeEvent, RefObject } from 'react'
import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'
import { LocationAutocomplete } from '../../Character/LocationAutocomplete'
import { StatDisplay } from '../../Character/StatDisplay'
import { GearMoveOutlet, useGearMoves } from '../../GearMove'
import { DiscCardObj } from '../DiscCard'
import { DiscMainStatGroup } from '../DiscMainStatGroup'
import { DiscRarityDropdown } from '../DiscRarityDropdown'
import { DiscSetAutocomplete } from '../DiscSetAutocomplete'
import type { DiscEditorSnackbarKind } from './DiscEditorSnackbarContext'
import { useDiscEditorSnackbar } from './DiscEditorSnackbarContext'
import { DiscScanPanel } from './DiscScanPanel'
import type { DiscEditorProps } from './index'
import SubstatInput from './SubstatInput'
import { playScanErrorSound } from './scanSounds'
import type { CycleTickResult } from './useGameCapture'
import { useGameCapture } from './useGameCapture'
import type { ScanPreview } from './useHandleScanningQueue'
import { useHandleScanningQueue } from './useHandleScanningQueue'

interface DiscReducerState {
  disc: Partial<ICachedDisc>
  matchDisc?: Partial<ICachedDisc>
  validatedDisc?: IDisc | undefined
  errors?: string[]
}
function handleSubstats(
  index: number,
  substat: ISubstat | undefined,
  disc: Partial<ICachedDisc>
): ISubstat[] {
  const substats = [...(disc.substats || [])]
  if (substat) {
    const oldIndex = substat?.key
      ? substats.findIndex((current) => current.key === substat.key)
      : -1
    if (oldIndex === -1 || oldIndex === index) substats[index] = substat
    // Already in used, swap the items instead
    else
      [substats[index], substats[oldIndex]] = [
        substats[oldIndex],
        substats[index],
      ]

    if (oldIndex !== -1 && substats[oldIndex] === undefined) {
      substats.splice(oldIndex, 1)
    }
  } else {
    substats.splice(index, 1)
  }

  return substats
}
function reducer(
  state: DiscReducerState,
  action: Partial<ICachedDisc> | 'clearSet'
): DiscReducerState {
  if (action === 'clearSet') {
    const disc = { ...state.disc }
    delete disc.setKey
    return { disc }
  }
  if (!action || Object.keys(action).length === 0)
    return {
      disc: {} as Partial<ICachedDisc>,
    }
  const disc = { ...state.disc, ...action }
  // The inventory parser supplies fallback keys. Wait for explicit choices
  // before validating a manually entered disc.
  if (!disc.setKey || !disc.slotKey) return { disc }
  const mainStats = discSlotToMainStatKeys[disc.slotKey]
  if (!disc.mainStatKey || !mainStats.includes(disc.mainStatKey))
    disc.mainStatKey = mainStats[0]
  const { validatedDisc, errors } = validateDiscBasedOnRarity(disc)

  // Validation can recreate the substat array even for a flag-only edit.
  const updated = { ...disc, ...validatedDisc }
  const flagsOnly = Object.keys(action).every(
    (key) => key === 'lock' || key === 'trash'
  )
  return {
    disc: updated,
    matchDisc: flagsOnly ? (state.matchDisc ?? state.disc) : updated,
    validatedDisc,
    errors,
  }
}
function useDiscValidation(discFromProp: Partial<ICachedDisc>) {
  const initial = useMemo(
    () => reducer({ disc: {} }, discFromProp),
    [discFromProp]
  )
  const [{ disc, matchDisc = disc, validatedDisc, errors }, setDisc] =
    useReducer(reducer, initial)
  if (usePrev(discFromProp) !== discFromProp) setDisc(discFromProp)

  const dirty = JSON.stringify(disc) !== JSON.stringify(initial.disc)
  return { disc, matchDisc, validatedDisc, errors, setDisc, dirty }
}

/**
 * Returns focus when the dialog around it closes. The dialog's own way would
 * scroll the page to an edited disc that moved to another place in the list.
 */
function ReturnFocus() {
  useEffect(() => {
    // This runs before the dialog takes the focus.
    const previous = document.activeElement
    return () => {
      if (previous instanceof HTMLElement)
        previous.focus({ preventScroll: true })
    }
  }, [])
  return null
}

export function DiscEditorBody({
  disc: discFromProp,
  pending,
  upload,
  allowUpload,
  onShow,
  onClose,
  fixedSlotKey,
  allowEmpty = false,
  disableSet = false,
  cancelEdit,
}: DiscEditorProps & {
  pending: RefObject<File[]>
  upload: RefObject<((files: File[]) => void) | null>
}) {
  const { t } = useTranslation(['disc', 'discNames_gen', 'charNames_gen', 'ui'])
  const titleId = useId()
  const { database } = useDatabaseContext()
  const { pushSnackbar } = useDiscEditorSnackbar()
  const { saveDisc } = useGearMoves()
  const { disc, matchDisc, validatedDisc, setDisc, errors, dirty } =
    useDiscValidation(discFromProp)
  const {
    prev,
    prevEditType,
  }: {
    prev: ICachedDisc | undefined
    prevEditType: 'edit' | 'duplicate' | 'upgrade' | ''
  } = useMemo(() => {
    const dbDisc = matchDisc.id && database.discs.get(matchDisc.id)
    if (dbDisc) return { prev: dbDisc, prevEditType: 'edit' }
    if (!matchDisc.setKey || !matchDisc.slotKey)
      return { prev: undefined, prevEditType: '' }
    const { duplicated, upgraded } = database.discs.findDups(
      matchDisc as ICachedDisc
    )
    return {
      prev: duplicated[0] ?? upgraded[0],
      prevEditType:
        duplicated.length !== 0
          ? 'duplicate'
          : upgraded.length !== 0
            ? 'upgrade'
            : '',
    }
  }, [matchDisc, database])

  const { rarity = 'S', level = 0 } = disc ?? {}
  const slotKey = fixedSlotKey ?? disc.slotKey
  const showDetails = !!disc.setKey && !!slotKey

  const {
    scannedData,
    scanError,
    processedNum,
    scanningNum,
    queueTotal,
    queueBusy,
    hasUploads,
    addCapture,
    warmOcr,
    uploadFiles,
    setScanDebug,
    clearQueue,
    clearScannedData,
  } = useHandleScanningQueue((scanned) => setDisc(scanned))

  const isValid = !errors?.length

  const clearEditor = useCallback(() => {
    cancelEdit?.()
    setDisc({})
    clearScannedData()
  }, [cancelEdit, clearScannedData, setDisc])
  const addDisc = useCallback(
    (discToAdd: IDisc) => {
      const result = saveDisc(undefined, discToAdd)
      if (result === 'failed') return false
      if (result === 'saved') pushSnackbar('added')
      clearEditor()
      return true
    },
    [saveDisc, pushSnackbar, clearEditor]
  )

  const updateDisc = useCallback(
    (
      id: string,
      discToUpdate: Partial<ICachedDisc>,
      kind: DiscEditorSnackbarKind = 'updated'
    ) => {
      const result = saveDisc(id, discToUpdate)
      if (result === 'failed') return false
      if (result === 'saved') pushSnackbar(kind)
      clearEditor()
      return true
    },
    [saveDisc, pushSnackbar, clearEditor]
  )
  const removeDisc = useCallback(
    (id: string) => {
      // The editor may have unsaved lock or owner changes. Confirm the
      // actual saved copy, including when a scan matched a duplicate.
      const saved = database.discs.get(id)
      if (!saved) return
      const prompt = t('editor.confirmDelete', {
        set: t(`discNames_gen:${saved.setKey}`),
        slot: saved.slotKey,
        location: saved.location
          ? t('editor.equippedBy', {
              owner: t(`charNames_gen:${saved.location}`),
            })
          : t('editor.inInventory'),
      })
      if (
        !window.confirm(
          saved.lock ? t('editor.lockedWarning') + prompt : prompt
        )
      )
        return
      database.discs.remove(id)
      pushSnackbar('removed')
      clearEditor()
    },
    [database.discs, clearEditor, pushSnackbar, t]
  )

  // An unrecognized screenshot or set leaves no validation errors, but no disc
  // to save either. Stopping the capture clears the scan and keeps its values.
  const setMissing = !!disc.mainStatKey && !disc.setKey
  const captureReady =
    isValid && !setMissing && (!scannedData || !!validatedDisc)
  const soundedScanRef = useRef<ScanPreview | undefined>(undefined)
  const soundedForPauseRef = useRef(false)
  const commitCaptureScan = useCallback((): CycleTickResult => {
    if (!captureReady) {
      if (!soundedForPauseRef.current) {
        playScanErrorSound()
        soundedForPauseRef.current = true
      }
      return 'pause'
    }
    if (validatedDisc) {
      const prevId = prev?.id
      const saved = prevId
        ? updateDisc(
            prevId,
            validatedDisc,
            prevEditType === 'duplicate' ? 'duplicate' : 'updated'
          )
        : addDisc(validatedDisc)
      if (!saved) {
        playScanErrorSound()
        soundedForPauseRef.current = true
        return 'pause'
      }
    }
    return 'proceed'
  }, [addDisc, captureReady, prev?.id, prevEditType, updateDisc, validatedDisc])

  const {
    capturePhase,
    captureDeadlineAt,
    isCapturing,
    scheduleCycleTimer,
    startCapture: startGameCapture,
    stopCapture,
  } = useGameCapture({
    onShow,
    onCapture: addCapture,
    queueBusy,
    onCycleTick: commitCaptureScan,
  })
  useEffect(() => {
    if (captureReady) soundedForPauseRef.current = false
  }, [captureReady])

  useEffect(() => {
    if (!scannedData) {
      soundedScanRef.current = undefined
      return
    }
    if (soundedScanRef.current === scannedData) return
    soundedScanRef.current = scannedData
    if (isCapturing) {
      if (!captureReady) {
        playScanErrorSound()
        soundedForPauseRef.current = true
      }
    } else if (scannedData.discMissing && scannedData.texts.length > 0) {
      playScanErrorSound()
    }
  }, [scannedData, captureReady, isCapturing])

  useEffect(() => {
    if (!captureReady) return
    if (capturePhase === 'paused' && !queueBusy) {
      scheduleCycleTimer()
    }
  }, [capturePhase, queueBusy, scheduleCycleTimer, captureReady])

  useEffect(() => {
    if (scanError && isCapturing) {
      playScanErrorSound()
      stopCapture()
    }
  }, [scanError, isCapturing, stopCapture])

  const stopScanning = useCallback(() => {
    stopCapture()
    clearQueue()
  }, [stopCapture, clearQueue])

  useEffect(() => {
    if (!allowUpload) return
    warmOcr()
    window.addEventListener('pagehide', stopScanning)
    return () => window.removeEventListener('pagehide', stopScanning)
  }, [allowUpload, warmOcr, stopScanning])

  const startCapture = useCallback(async () => {
    soundedForPauseRef.current = false
    warmOcr()
    await startGameCapture()
  }, [startGameCapture, warmOcr])

  const setSubstat = useCallback(
    (index: number, substat?: ISubstat) => {
      const substats = handleSubstats(index, substat, disc)

      setDisc({ substats })
    },
    [disc, setDisc]
  )

  const theme = useTheme()
  const grmd = useMediaQuery(theme.breakpoints.up('md'))
  const removeId = disc?.id || prev?.id
  const texts = scannedData?.texts
  const canClearDisc = () =>
    scannedData
      ? window.confirm(t('editor.clearScan'))
      : !dirty || window.confirm(t('editor.clearPrompt'))
  const onCloseModal = () => {
    if (!canClearDisc()) return
    stopCapture()
    onClose()
    clearEditor()
  }

  const onUpload = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      if (!e.target) return
      uploadFiles(e.target.files)
      e.target.value = '' // reset the value so the same file can be uploaded again...
    },
    [uploadFiles]
  )

  useEffect(() => {
    upload.current = uploadFiles
    // Wait for the queue's effects to settle, including Strict Mode's remount.
    queueMicrotask(() => {
      if (upload.current === uploadFiles && pending.current.length)
        uploadFiles(pending.current.splice(0))
    })
    return () => {
      upload.current = null
    }
  }, [uploadFiles, pending, upload])

  return (
    <Suspense fallback={false}>
      <ModalWrapper
        open
        disableRestoreFocus
        onClose={onCloseModal}
        containerProps={{
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          maxWidth: showDetails || allowUpload ? 'lg' : 'sm',
          sx: { p: 1, minHeight: '100dvh' },
        }}
      >
        <CardThemed
          bgt="dark"
          sx={{
            display: 'flex',
            flexDirection: 'column',
            maxHeight: 'calc(100dvh - 16px)',
            '& .MuiButton-contained.MuiButton-colorSuccess:not(.Mui-disabled)':
              {
                bgcolor: darken(theme.palette.success.main, 0.24),
                color: 'common.white',
                '&:hover': {
                  bgcolor: darken(theme.palette.success.main, 0.34),
                },
              },
            '@media (pointer: coarse)': {
              '& .MuiButton-root': { minHeight: 44 },
            },
          }}
        >
          <ReturnFocus />
          <CardHeader
            title={t('editor.title')}
            slotProps={{ title: { id: titleId, variant: 'h6' } }}
            sx={{
              p: { xs: 1, sm: 2 },
              flexShrink: 0,
              '& .MuiCardHeader-action': { m: 0 },
            }}
            action={
              <>
                {allowEmpty && (
                  <Button
                    variant="text"
                    color="inherit"
                    startIcon={<ReplayIcon />}
                    disabled={!scannedData && !disc.id && !dirty}
                    onClick={() => canClearDisc() && clearEditor()}
                  >
                    {t('editor.btnClear')}
                  </Button>
                )}
                <IconButton
                  sx={{ p: 1.25 }}
                  aria-label={t('editor.close')}
                  onClick={onCloseModal}
                >
                  <CloseIcon />
                </IconButton>
              </>
            }
          />
          <CardContent
            sx={{ overflowY: 'auto', p: { xs: 1, sm: 2 }, pt: { sm: 1 } }}
          >
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                mb: prev ? 2 : 0,
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr)',
                  md:
                    showDetails || allowUpload
                      ? 'repeat(2, minmax(0, 1fr))'
                      : 'minmax(0, 1fr)',
                },
                gridTemplateAreas: showDetails
                  ? {
                      xs: '"fields" "stats" "scan"',
                      md: '"fields stats" "scan stats"',
                    }
                  : {
                      xs: '"fields" "scan"',
                      md: allowUpload ? '"fields scan"' : '"fields"',
                    },
              }}
            >
              <Box
                sx={{
                  gridArea: 'fields',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.5,
                }}
              >
                <DiscSetAutocomplete
                  // A scan can leave a saved disc without a set. The choice
                  // stays open until the disc is saved.
                  disabled={
                    disableSet ||
                    (!!disc.id && !!disc.setKey && !scannedData?.setMissing)
                  }
                  size="small"
                  discSetKey={disc.setKey ?? ''}
                  setDiscSetKey={(key) =>
                    setDisc(
                      key
                        ? { setKey: key, ...(slotKey && { slotKey }) }
                        : 'clearSet'
                    )
                  }
                  label={
                    disc.setKey
                      ? t('autocompleteLabels.set')
                      : t('editor.chooseSet')
                  }
                />
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    flexWrap: 'wrap',
                  }}
                >
                  <Typography
                    sx={{ color: 'text.secondary', flex: '1 1 5rem' }}
                  >
                    {slotKey ? t('slotName', { slotKey }) : t('slot')}
                  </Typography>
                  <Box
                    role="group"
                    aria-label={t('slot')}
                    sx={{
                      display: 'flex',
                      gap: 0.5,
                      flex: '6 1 18rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    {allDiscSlotKeys.map((sk) => (
                      <Button
                        key={sk}
                        aria-label={t('slotName', { slotKey: sk })}
                        aria-pressed={sk === slotKey}
                        color={sk === slotKey ? 'success' : 'primary'}
                        onClick={() => setDisc({ slotKey: sk })}
                        disabled={!!disc.id || !!fixedSlotKey}
                        sx={{
                          flex: '1 0 44px',
                          minWidth: 44,
                          px: 0.5,
                          ...(sk === slotKey && {
                            '&.Mui-disabled': {
                              bgcolor: darken(theme.palette.success.main, 0.24),
                              color: 'common.white',
                            },
                          }),
                        }}
                      >
                        {sk}
                      </Button>
                    ))}
                  </Box>
                </Box>
                {showDetails && (
                  <>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      <DiscRarityDropdown
                        aria-label={`${t('editor.rarity')} ${rarity}`}
                        rarity={rarity}
                        onRarityChange={(rarity) => setDisc({ rarity })}
                        disabled={!!disc.id}
                      />
                      <Box
                        sx={{ display: 'flex', gap: 0.5, flex: '1 1 12rem' }}
                      >
                        <Button
                          aria-label={t('editor.decreaseLevel')}
                          onClick={() => setDisc({ level: level - 1 })}
                          disabled={level === 0}
                          sx={{ minWidth: 44 }}
                        >
                          -
                        </Button>
                        <TextField
                          label={t('editor.level')}
                          size="small"
                          sx={{ flex: '1 0 5rem' }}
                          slotProps={{
                            htmlInput: {
                              inputMode: 'numeric',
                              style: {
                                textAlign: 'center',
                                fontVariantNumeric: 'tabular-nums',
                              },
                            },
                          }}
                          value={level}
                          onChange={(e) =>
                            setDisc({
                              level: Number.parseInt(e.target.value) || 0,
                            })
                          }
                        />
                        <Button
                          aria-label={t('editor.increaseLevel')}
                          onClick={() => setDisc({ level: level + 1 })}
                          disabled={level === discMaxLevel[rarity]}
                          sx={{ minWidth: 44 }}
                        >
                          +
                        </Button>
                      </Box>
                    </Box>
                    <Box
                      role="group"
                      aria-label={t('editor.level')}
                      sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}
                    >
                      {range(0, discMaxLevel[rarity] / 3)
                        .map((i) => 3 * i)
                        .map((i) => (
                          <Button
                            key={i}
                            aria-label={t('editor.setLevel', { level: i })}
                            aria-pressed={level === i}
                            color={level === i ? 'success' : 'primary'}
                            onClick={() => setDisc({ level: i })}
                            sx={{
                              flex: '1 0 44px',
                              minWidth: 44,
                              px: 0.5,
                            }}
                          >
                            {i}
                          </Button>
                        ))}
                    </Box>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 1,
                      }}
                    >
                      <Typography sx={{ color: 'text.secondary' }}>
                        {t('mainStat')}
                      </Typography>
                      {disc.mainStatKey && (
                        <>
                          <StatDisplay statKey={disc.mainStatKey} showPercent />
                          <Typography
                            sx={{
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {toPercent(
                              getDiscMainStatVal(
                                rarity,
                                disc.mainStatKey,
                                level
                              ),
                              disc.mainStatKey
                            ).toFixed(statKeyToFixed(disc.mainStatKey))}
                            {getUnitStr(disc.mainStatKey)}
                          </Typography>
                        </>
                      )}
                      <DiscMainStatGroup
                        slotKey={slotKey}
                        statKey={disc.mainStatKey}
                        setStatKey={(mainStatKey) => setDisc({ mainStatKey })}
                      />
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <LocationAutocomplete
                        aria-label={t('editor.owner')}
                        discSlotKey={slotKey}
                        discId={disc.id ?? ''}
                        locKey={disc.location ?? ''}
                        setLocKey={(charKey) => setDisc({ location: charKey })}
                        sx={{ minWidth: 0, flexGrow: 1 }}
                      />
                      <Button
                        aria-label={t('editor.lock')}
                        aria-pressed={!!disc.lock}
                        onClick={() => setDisc({ lock: !disc.lock })}
                        color={disc.lock ? 'success' : 'primary'}
                        sx={{ minWidth: 44, px: 1 }}
                      >
                        {disc.lock ? <LockIcon /> : <LockOpenIcon />}
                      </Button>
                    </Box>
                  </>
                )}
              </Box>
              {showDetails && (
                <Box
                  sx={{
                    gridArea: 'stats',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                    containerType: 'inline-size',
                  }}
                >
                  {[0, 1, 2, 3].map((index) => (
                    <SubstatInput
                      rarity={rarity}
                      key={index}
                      index={index}
                      disc={disc}
                      setSubstat={setSubstat}
                    />
                  ))}
                  {!isValid && (
                    <Alert
                      variant="filled"
                      severity="error"
                      sx={{ whiteSpace: 'pre-line' }}
                    >
                      {errors?.join('\n')}
                    </Alert>
                  )}
                </Box>
              )}
              {allowUpload && (
                <Box sx={{ gridArea: 'scan' }}>
                  <DiscScanPanel
                    uploadLabel={t('editor.uploadBtn')}
                    onUpload={onUpload}
                    onDebugChange={setScanDebug}
                    capturePhase={capturePhase}
                    captureDeadlineAt={captureDeadlineAt}
                    onToggleCapture={
                      !isCapturing
                        ? startCapture
                        : hasUploads
                          ? stopCapture
                          : stopScanning
                    }
                    {...(scannedData && { preview: scannedData })}
                    queueTotal={queueTotal}
                    processedNum={processedNum}
                    scanningNum={scanningNum}
                    onClearQueue={stopScanning}
                  />
                  {scanError && (
                    <Alert
                      severity="error"
                      sx={{ mt: 1 }}
                      action={
                        scanError === 'load' && (
                          <Button
                            color="inherit"
                            size="small"
                            startIcon={<RefreshIcon />}
                            onClick={() => location.reload()}
                          >
                            {t('ui:error.reload')}
                          </Button>
                        )
                      }
                    >
                      {t(
                        scanError === 'load'
                          ? 'editor.scanLoadFailed'
                          : 'editor.scanFailed'
                      )}
                    </Alert>
                  )}
                  {!!texts?.length && (
                    <Alert
                      severity="warning"
                      sx={{ mt: 1, whiteSpace: 'pre-line' }}
                    >
                      {texts.join('\n')}
                    </Alert>
                  )}
                </Box>
              )}
            </Box>

            {/* Duplicate/Updated/Edit UI */}
            {prev && (
              <Grid
                container
                sx={{ justifyContent: 'space-around' }}
                spacing={1}
              >
                <Grid
                  sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
                  size={{
                    xs: 12,
                    md: 5.5,
                    lg: 4,
                  }}
                >
                  <CardThemed bgt="light">
                    <Typography
                      variant="h6"
                      sx={{
                        py: 1,
                        color: 'text.secondary',
                        textAlign: 'center',
                      }}
                    >
                      {prevEditType !== 'edit'
                        ? prevEditType === 'duplicate'
                          ? t('editor.dupeDisc')
                          : t('editor.updateDisc')
                        : t('editor.beforeEdit')}
                    </Typography>
                  </CardThemed>
                  <DiscCardObj disc={prev} />
                </Grid>
                {grmd && (
                  <Grid
                    size={{
                      md: 1,
                    }}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <CardThemed bgt="light" sx={{ display: 'flex' }}>
                      <ChevronRightIcon sx={{ fontSize: 40 }} />
                    </CardThemed>
                  </Grid>
                )}
                <Grid
                  sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
                  size={{
                    xs: 12,
                    md: 5.5,
                    lg: 4,
                  }}
                >
                  <CardThemed bgt="light">
                    <Typography
                      variant="h6"
                      sx={{
                        py: 1,
                        color: 'text.secondary',
                        textAlign: 'center',
                      }}
                    >
                      {t('editor.preview')}
                    </Typography>
                  </CardThemed>
                  {validatedDisc && <DiscCardObj disc={validatedDisc} />}
                </Grid>
              </Grid>
            )}
          </CardContent>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              flexShrink: 0,
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'flex-end',
              p: { xs: 1, sm: 2 },
              pb: 'max(8px, env(safe-area-inset-bottom))',
              borderTop: 1,
              borderColor: 'contentLight.main',
              '& .MuiButton-root': { px: { xs: 1, sm: 2 } },
              '& .MuiButton-startIcon': {
                display: { xs: 'none', sm: 'inherit' },
              },
            }}
          >
            {!!removeId && (
              <Button
                startIcon={<DeleteForeverIcon />}
                onClick={() => removeDisc(removeId)}
                color="error"
                sx={{ mr: 'auto' }}
              >
                {t('editor.delete')}
              </Button>
            )}
            <Button variant="text" color="inherit" onClick={onCloseModal}>
              {t('editor.cancel')}
            </Button>
            {prev && prevEditType !== 'edit' && (
              <Button
                startIcon={<UpdateIcon />}
                onClick={() =>
                  validatedDisc && updateDisc(prev.id, validatedDisc)
                }
                disabled={!validatedDisc || !isValid}
                color="success"
              >
                {t('editor.btnUpdate')}
              </Button>
            )}
            {prevEditType === 'edit' && prev?.id ? (
              <Button
                startIcon={<SaveIcon />}
                onClick={() => updateDisc(prev.id, disc)}
                disabled={!validatedDisc || !isValid}
                color="primary"
              >
                {t('editor.btnSave')}
              </Button>
            ) : (
              <Button
                startIcon={<AddIcon />}
                onClick={() => validatedDisc && addDisc(validatedDisc)}
                disabled={!validatedDisc || !isValid}
                color={prevEditType === 'duplicate' ? 'warning' : 'primary'}
              >
                {t('editor.btnAdd')}
              </Button>
            )}
          </Box>
          <GearMoveOutlet />
        </CardThemed>
      </ModalWrapper>
    </Suspense>
  )
}
