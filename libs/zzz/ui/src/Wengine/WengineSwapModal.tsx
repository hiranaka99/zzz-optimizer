import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { useMediaQueryUp } from '@genshin-optimizer/common/react-util'
import {
  CardThemed,
  ImgIcon,
  ModalWrapper,
  ShowingAndSortOptionSelect,
  SolidToggleButtonGroup,
  useInfScroll,
} from '@genshin-optimizer/common/ui'
import {
  filterFunction,
  handleMultiSelect,
  sortFunction,
} from '@genshin-optimizer/common/util'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
import type {
  Raritykey,
  SpecialtyKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { allRaritykeys, allSpecialtyKeys } from '@genshin-optimizer/zzz/consts'
import { initialWengine } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import RemoveCircleIcon from '@mui/icons-material/RemoveCircle'
import {
  Box,
  Button,
  CardActionArea,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  IconButton,
  Skeleton,
  TextField,
  ToggleButton,
  Typography,
} from '@mui/material'
import type { ChangeEvent } from 'react'
import {
  Suspense,
  useCallback,
  useDeferredValue,
  useMemo,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { LocationOptionsProvider } from '../Character/LocationAutocomplete'
import { GearMoveOutlet } from '../GearMove'
import { WengineEditor, WengineSelectionModal } from './lazy'
import { WengineCard } from './WengineCard'
import { useWengineNames } from './WengineTrans'
import {
  wengineFilterConfigs,
  wengineSortConfigs,
  wengineSortMap,
} from './wengineSortUtil'

const numToShowMap = { xs: 2 * 3, sm: 2 * 3, md: 3 * 3, lg: 4 * 3, xl: 4 * 3 }
const rarityHandler = handleMultiSelect([...allRaritykeys])
const wengineTypeHandler = handleMultiSelect([...allSpecialtyKeys])

type WengineSwapModalProps = {
  wengineId: string
  onChangeId: (id: string) => void
  wengineTypeKey: SpecialtyKey
  show: boolean
  onClose: () => void
}

function useSwapFilters(wengineTypeKey: SpecialtyKey) {
  const [rarity, setRarity] = useState<Raritykey[]>(['S', 'A', 'B'])
  const [specialty, setWengineType] = useState<SpecialtyKey[]>([wengineTypeKey])
  const [searchTerm, setSearchTerm] = useState('')
  return {
    rarity,
    setRarity,
    specialty,
    setWengineType,
    searchTerm,
    setSearchTerm,
  }
}

export function WengineSwapModal(props: WengineSwapModalProps) {
  const filters = useSwapFilters(props.wengineTypeKey)
  return props.show ? <WengineSwapModalBody {...props} {...filters} /> : null
}

function WengineSwapModalBody({
  wengineId,
  onChangeId,
  wengineTypeKey,
  show,
  onClose,
  rarity,
  setRarity,
  specialty,
  setWengineType,
  searchTerm,
  setSearchTerm,
}: WengineSwapModalProps & ReturnType<typeof useSwapFilters>) {
  const { t } = useTranslation(['page_characters', 'page_wengine'])
  const title = t('page_characters:tabEquip.swapWengine')
  const { database } = useDatabaseContext()
  const [newWengineModalShow, setnewWengineModalShow] = useState<boolean>()

  const [editWengineId, setEditWengineId] = useState('')
  const newWengine = useCallback(
    (wengineKey: WengineKey) => {
      setEditWengineId(database.wengines.new(initialWengine(wengineKey)))
    },
    [database]
  )
  const resetEditWengine = useCallback(() => setEditWengineId(''), [])

  const brPt = useMediaQueryUp()

  const deferredSearchTerm = useDeferredValue(searchTerm)
  const names = useWengineNames()

  // Swap accepts compact keys in addition to the displayed names.
  const filters = useMemo(() => wengineFilterConfigs(names, true), [names])
  const sortConfigs = useMemo(() => wengineSortConfigs(names), [names])
  const allWengines = useDataManagerValues(database.wengines)
  const wengineIds = useMemo(() => {
    const filterFunc = filterFunction(
      { specialty, rarity, name: deferredSearchTerm },
      filters
    )
    const sortFunc = sortFunction(
      wengineSortMap['level'] ?? [],
      false,
      sortConfigs
    )
    let wengineIds = allWengines
      .filter(filterFunc)
      .sort(sortFunc)
      .map((wengine) => wengine.id)
    if (wengineId && database.wengines.get(wengineId)) {
      // always show wengineIds first if it exists
      wengineIds = wengineIds.filter((id) => id !== wengineId) // remove
      wengineIds.unshift(wengineId) // add to beginnig
    }
    return wengineIds
  }, [
    specialty,
    rarity,
    deferredSearchTerm,
    filters,
    sortConfigs,
    allWengines,
    wengineId,
    database.wengines,
  ])

  const { numShow, setTriggerElement } = useInfScroll(
    numToShowMap[brPt],
    wengineIds.length
  )
  const wengineIdsToShow = useMemo(
    () => wengineIds.slice(0, numShow),
    [wengineIds, numShow]
  )

  // for pagination
  const totalShowing = `${wengineIds.length}`

  const showingTextProps = {
    numShowing: wengineIdsToShow.length,
    total: totalShowing,
    t: t,
    namespace: 'page_wengine',
  }
  const setSwapWengineId = useCallback(
    (swapWengineId: string | '') => {
      // The new piece can suspend the page to load its sheet. A dialog that is
      // still open then hides the message about the swap from screen readers.
      flushSync(onClose)
      onChangeId(swapWengineId)
    },
    [onChangeId, onClose]
  )

  return (
    <>
      <Suspense fallback={false}>
        {newWengineModalShow !== undefined && (
          <WengineSelectionModal
            show={newWengineModalShow}
            onHide={() => setnewWengineModalShow(false)}
            onSelect={newWengine}
            wengineTypeFilter={wengineTypeKey}
          />
        )}
      </Suspense>
      {/* Editor/character detail display */}
      <Suspense fallback={false}>
        {editWengineId && (
          <WengineEditor
            wengineId={editWengineId}
            footer
            onClose={resetEditWengine}
          />
        )}
      </Suspense>
      <ModalWrapper
        open={show}
        onClose={onClose}
        containerProps={{
          role: 'dialog',
          'aria-modal': true,
          'aria-label': title,
        }}
      >
        <CardThemed>
          <CardHeader
            title={
              <Typography
                variant="h6"
                sx={{
                  display: 'flex',
                  gap: 1,
                }}
              >
                {wengineTypeKey ? (
                  <ImgIcon src={specialtyDefIcon(wengineTypeKey)} />
                ) : null}
                <span>{title}</span>
              </Typography>
            }
            action={
              <IconButton aria-label={t('ui:close')} onClick={onClose}>
                <CloseIcon />
              </IconButton>
            }
          />
          <Divider />
          <CardContent
            sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
          >
            <Grid container spacing={1}>
              <Grid>
                <SolidToggleButtonGroup
                  sx={{ height: '100%', flexWrap: 'wrap' }}
                  value={specialty}
                >
                  {allSpecialtyKeys.map((sk) => (
                    <ToggleButton
                      key={sk}
                      value={sk}
                      aria-label={t(`page_wengine:specialty.${sk}`)}
                      onClick={() =>
                        setWengineType(wengineTypeHandler(specialty, sk))
                      }
                    >
                      <ImgIcon src={specialtyDefIcon(sk)} size={2} sideMargin />
                    </ToggleButton>
                  ))}
                </SolidToggleButtonGroup>
              </Grid>
              <Grid>
                <SolidToggleButtonGroup
                  sx={{ height: '100%' }}
                  value={rarity}
                  size="small"
                >
                  {allRaritykeys.map((rarityKey) => (
                    <ToggleButton
                      key={rarityKey}
                      value={rarityKey}
                      onClick={() =>
                        setRarity(rarityHandler(rarity, rarityKey))
                      }
                    >
                      <Box
                        sx={{
                          display: 'flex',
                        }}
                      >
                        <strong>{rarityKey}</strong>
                      </Box>
                    </ToggleButton>
                  ))}
                </SolidToggleButtonGroup>
              </Grid>
              <Grid
                sx={{
                  flexGrow: 1,
                }}
              >
                <TextField
                  autoFocus
                  size="small"
                  value={searchTerm}
                  onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                    setSearchTerm(e.target.value)
                  }
                  label={t('page_wengine:wengineName')}
                  sx={{ height: '100%' }}
                  slotProps={{
                    input: {
                      sx: { height: '100%' },
                    },
                  }}
                />
              </Grid>
            </Grid>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <ShowingAndSortOptionSelect showingTextProps={showingTextProps} />
            </Box>
            <Button
              fullWidth
              onClick={() => setnewWengineModalShow(true)}
              color="info"
              startIcon={<AddIcon />}
            >
              {t('page_wengine:addWengine')}
            </Button>
            <Suspense
              fallback={
                <Skeleton variant="rectangular" width="100%" height={1000} />
              }
            >
              <LocationOptionsProvider>
                <Grid container spacing={1} sx={{ mt: 1 }}>
                  {/* only show "unequip" when a wengine is equipped */}
                  {wengineId && (
                    <Grid
                      size={{
                        xs: 12,
                        sm: 6,
                        md: 4,
                        lg: 3,
                      }}
                    >
                      <CardThemed
                        bgt="light"
                        sx={{ width: '100%', height: '100%' }}
                      >
                        <CardActionArea
                          sx={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                          onClick={() => setSwapWengineId('')}
                        >
                          <Box
                            sx={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                            }}
                          >
                            <RemoveCircleIcon sx={{ fontSize: '10em' }} />
                            <Typography>
                              {t('page_wengine:unequipWengine')}
                            </Typography>
                          </Box>
                        </CardActionArea>
                      </CardThemed>
                    </Grid>
                  )}
                  {wengineIdsToShow.map((id) => (
                    <Grid
                      key={id}
                      sx={(theme) => ({
                        ...(wengineId === id && {
                          '> .MuiCard-root': {
                            outline: `${theme.spacing(0.5)} solid ${
                              theme.palette.warning.main
                            }`,
                          },
                        }),
                      })}
                      size={{
                        xs: 12,
                        sm: 6,
                        md: 4,
                        lg: 3,
                      }}
                    >
                      <WengineCard
                        wengineId={id}
                        onEdit={setEditWengineId}
                        onClick={
                          wengineId === id ? undefined : setSwapWengineId
                        }
                      />
                    </Grid>
                  ))}
                </Grid>
              </LocationOptionsProvider>
            </Suspense>
            {wengineIds.length !== wengineIdsToShow.length && (
              <Skeleton
                ref={(node) => {
                  if (!node) return
                  setTriggerElement(node)
                }}
                sx={{ borderRadius: 1 }}
                variant="rectangular"
                width="100%"
                height={100}
              />
            )}
          </CardContent>
          <GearMoveOutlet />
        </CardThemed>
      </ModalWrapper>
    </>
  )
}
