import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import {
  CardThemed,
  ImgIcon,
  ModalWrapper,
  ShowingItem,
  SolidToggleButtonGroup,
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
import {
  Button,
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
import { Suspense, useDeferredValue, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LocationOptionsProvider } from '../Character/LocationAutocomplete'
import { GearMoveOutlet } from '../GearMove'
import { SwapGrid, swapIds, useSwapList } from '../GearMove/SwapGrid'
import { WengineEditor, WengineSelectionModal } from './lazy'
import { WengineCard } from './WengineCard'
import { useWengineNames } from './WengineTrans'
import {
  wengineFilterConfigs,
  wengineSortConfigs,
  wengineSortMap,
} from './wengineSortUtil'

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
  const [newWengineModalShow, setNewWengineModalShow] = useState<boolean>()

  const [editWengineId, setEditWengineId] = useState('')
  function newWengine(wengineKey: WengineKey) {
    setEditWengineId(database.wengines.new(initialWengine(wengineKey)))
  }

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
    return swapIds(
      allWengines,
      wengineId,
      filterFunc,
      sortFunction(wengineSortMap.level, false, sortConfigs)
    )
  }, [
    specialty,
    rarity,
    deferredSearchTerm,
    filters,
    sortConfigs,
    allWengines,
    wengineId,
  ])

  const { visibleIds, select, loadMore } = useSwapList(
    wengineIds,
    onClose,
    onChangeId
  )

  return (
    <>
      <Suspense fallback={false}>
        {newWengineModalShow !== undefined && (
          <WengineSelectionModal
            show={newWengineModalShow}
            onHide={() => setNewWengineModalShow(false)}
            onSelect={newWengine}
            wengineTypeFilter={wengineTypeKey}
          />
        )}
      </Suspense>
      <Suspense fallback={false}>
        {editWengineId && (
          <WengineEditor
            wengineId={editWengineId}
            footer
            onClose={() => setEditWengineId('')}
          />
        )}
      </Suspense>
      <ModalWrapper
        open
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
                <ImgIcon src={specialtyDefIcon(wengineTypeKey)} />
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
                      <strong>{rarityKey}</strong>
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
                  onChange={(e) => setSearchTerm(e.target.value)}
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
            <ShowingItem
              numShowing={visibleIds.length}
              total={String(wengineIds.length)}
              t={t}
              namespace="page_wengine"
            />
            <Button
              fullWidth
              onClick={() => setNewWengineModalShow(true)}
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
                <SwapGrid
                  ids={visibleIds}
                  equippedId={wengineId}
                  unequipLabel={t('page_wengine:unequipWengine')}
                  onUnequip={() => select('')}
                >
                  {(id, selected) => (
                    <WengineCard
                      wengineId={id}
                      onEdit={setEditWengineId}
                      onClick={selected ? undefined : select}
                    />
                  )}
                </SwapGrid>
              </LocationOptionsProvider>
            </Suspense>
            {loadMore}
          </CardContent>
          <GearMoveOutlet />
        </CardThemed>
      </ModalWrapper>
    </>
  )
}
