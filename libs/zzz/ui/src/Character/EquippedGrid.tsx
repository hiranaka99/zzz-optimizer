import { ImgIcon } from '@genshin-optimizer/common/ui'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
import type { DiscSlotKey, SpecialtyKey } from '@genshin-optimizer/zzz/consts'
import { allSpecialtyKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  useDatabaseContext,
  useDisc,
  useDiscs,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import { Box, Button, Grid, Stack, Tooltip } from '@mui/material'
import {
  type ComponentProps,
  lazy,
  memo,
  Suspense,
  useCallback,
  useContext,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { DiscCardObj, DiscEditor, DiscEditorSnackbarProvider } from '../Disc'
import { gearSlotAttribute, useGearMoves } from '../GearMove'
import { WengineCardObj } from '../Wengine'
import { WengineEditor } from '../Wengine/lazy'

const DiscSwapModal = lazy(() =>
  import('../Disc/DiscSwapModal.js').then(({ DiscSwapModal }) => ({
    default: DiscSwapModal,
  }))
)
const WengineSwapModal = lazy(() =>
  import('../Wengine/WengineSwapModal.js').then(({ WengineSwapModal }) => ({
    default: WengineSwapModal,
  }))
)

// Keep filters after the first visit without loading a dialog per empty slot.
function useSwapDialog(
  props:
    | Omit<ComponentProps<typeof WengineSwapModal>, 'show' | 'onClose'>
    | Omit<ComponentProps<typeof DiscSwapModal>, 'show' | 'onClose'>
) {
  const [show, setShow] = useState<boolean>()
  const onClose = () => setShow(false)
  const dialog = show !== undefined && (
    <Suspense fallback={null}>
      {'slotKey' in props ? (
        <DiscSwapModal {...props} show={show} onClose={onClose} />
      ) : (
        <WengineSwapModal {...props} show={show} onClose={onClose} />
      )}
    </Suspense>
  )
  return [() => setShow(true), dialog] as const
}

const columns = {
  xs: 1,
  sm: 2,
  md: 2,
  lg: 3,
  xl: 3,
} as const

export function EquippedGrid() {
  const character = useContext(CharacterContext)
  const characterKey = character?.key
  const { equip } = useGearMoves()
  const setWengine = useCallback(
    (id: string) => characterKey && equip(characterKey, 'wengine', id),
    [characterKey, equip]
  )
  const setDisc = useCallback(
    (slotKey: DiscSlotKey, id: string | null) =>
      characterKey && equip(characterKey, slotKey, id),
    [characterKey, equip]
  )
  const [discIdToEdit, setDiscIdToEdit] = useState<string | undefined>()
  const [editWengineId, setEditorWengineId] = useState('')
  const onEditWengine = useCallback((id: string) => {
    setEditorWengineId(id)
  }, [])
  const wengine = useWengine(character?.equippedWengine)
  const characterType = character
    ? getCharacterMeta(character.key).specialty
    : allSpecialtyKeys[0]
  const discs = useDiscs(character?.equippedDiscs)
  const disc = useDisc(discIdToEdit)

  return (
    <DiscEditorSnackbarProvider>
      <Box>
        <Stack spacing={2}>
          <Suspense fallback={false}>
            {editWengineId && (
              <WengineEditor
                wengineId={editWengineId}
                footer
                onClose={() => setEditorWengineId('')}
                extraButtons={
                  <LargeWeaponSwapButton
                    wengineId={wengine?.id || ''}
                    wengineTypeKey={characterType}
                    onChangeId={setWengine}
                  />
                }
              />
            )}
          </Suspense>
          <Suspense fallback={false}>
            {disc && (
              <DiscEditor
                disc={disc}
                show={!!discIdToEdit}
                onShow={() => setDiscIdToEdit(discIdToEdit)}
                onClose={() => setDiscIdToEdit(undefined)}
                cancelEdit={() => setDiscIdToEdit(undefined)}
              />
            )}
          </Suspense>
          <Box>
            {wengine?.id ? (
              <WengineCardObj
                wengine={wengine}
                onEdit={() => onEditWengine(wengine.id)}
                extraButtons={
                  <WengineSwapButton
                    wengineId={wengine.id}
                    wengineTypeKey={characterType}
                    onChangeId={setWengine}
                  />
                }
              />
            ) : (
              <WeaponSwapCard
                wengineId=""
                wengineTypeKey={characterType}
                onChangeId={setWengine}
              />
            )}
          </Box>
          <Box>
            <Grid columns={columns} container spacing={1}>
              {Object.entries(discs).map(([slotKey, disc]) => (
                <EquippedDiscSlot
                  key={slotKey}
                  slotKey={slotKey}
                  disc={disc}
                  setDisc={setDisc}
                  onEdit={setDiscIdToEdit}
                />
              ))}
            </Grid>
          </Box>
        </Stack>
      </Box>
    </DiscEditorSnackbarProvider>
  )
}

// Keep each card and its swap controls stable across unrelated character edits.
const EquippedDiscSlot = memo(function EquippedDiscSlot({
  slotKey,
  disc,
  setDisc,
  onEdit,
}: {
  slotKey: DiscSlotKey
  disc?: ICachedDisc
  setDisc: (slotKey: DiscSlotKey, id: string | null) => void
  onEdit: (id: string) => void
}) {
  const { database } = useDatabaseContext()
  function change(id: string | null) {
    setDisc(slotKey, id)
  }
  return (
    <Grid size={1}>
      {disc?.id ? (
        <DiscCardObj
          disc={disc}
          extraButtons={
            <DiscSwapButtonButton
              disc={disc}
              slotKey={slotKey}
              onChangeId={change}
            />
          }
          onEdit={() => onEdit(disc.id)}
          onLockToggle={() => database.discs.set(disc.id, { lock: !disc.lock })}
        />
      ) : (
        <DiscSwapCard slotKey={slotKey} onChangeId={change} />
      )}
    </Grid>
  )
})

export function WeaponSwapCard({
  wengineId,
  wengineTypeKey,
  onChangeId,
}: {
  wengineId: string
  wengineTypeKey: SpecialtyKey
  onChangeId: (id: string) => void
}) {
  const [onOpen, dialog] = useSwapDialog({
    wengineId,
    wengineTypeKey,
    onChangeId,
  })
  const { t } = useTranslation('page_characters')
  return (
    <>
      <Button
        {...gearSlotAttribute('wengine')}
        fullWidth
        onClick={onOpen}
        color="info"
        startIcon={<ImgIcon src={specialtyDefIcon(wengineTypeKey)} />}
        sx={{ minHeight: 56, color: 'common.black' }}
      >
        {t('tabEquip.chooseWengine')}
      </Button>
      {dialog}
    </>
  )
}

export function DiscSwapCard({
  slotKey,
  onChangeId,
}: {
  slotKey: DiscSlotKey
  onChangeId: (id: string | null) => void
}) {
  const [onOpen, dialog] = useSwapDialog({
    disc: undefined,
    slotKey,
    onChangeId,
  })
  const { t } = useTranslation('page_characters')
  return (
    <>
      <Button
        {...gearSlotAttribute(slotKey)}
        fullWidth
        onClick={onOpen}
        color="info"
        sx={{ minHeight: 56, height: '100%', color: 'common.black' }}
      >
        {t('tabEquip.chooseDisc', { slotKey })}
      </Button>
      {dialog}
    </>
  )
}
function DiscSwapButtonButton({
  disc,
  slotKey,
  onChangeId,
}: {
  disc: ICachedDisc
  slotKey: DiscSlotKey
  onChangeId: (id: string | null) => void
}) {
  const { t } = useTranslation('page_characters')
  const [onOpen, dialog] = useSwapDialog({ disc, slotKey, onChangeId })
  return (
    <>
      <Tooltip
        title={t('tabEquip.swapDisc', { slotKey })}
        placement="top"
        arrow
      >
        <Button
          {...gearSlotAttribute(slotKey)}
          color="info"
          size="small"
          onClick={onOpen}
        >
          <SwapHorizIcon />
        </Button>
      </Tooltip>
      {dialog}
    </>
  )
}

function WengineSwapButton({
  wengineId,
  wengineTypeKey,
  onChangeId,
}: {
  wengineId: string
  wengineTypeKey: SpecialtyKey
  onChangeId: (id: string) => void
}) {
  const { t } = useTranslation('page_characters')

  const [onOpen, dialog] = useSwapDialog({
    wengineId,
    wengineTypeKey,
    onChangeId,
  })
  return (
    <>
      <Tooltip title={t('tabEquip.swapWengine')} placement="top" arrow>
        <Button
          {...gearSlotAttribute('wengine')}
          color="info"
          size="small"
          onClick={onOpen}
        >
          <SwapHorizIcon />
        </Button>
      </Tooltip>
      {dialog}
    </>
  )
}

function LargeWeaponSwapButton({
  wengineId,
  wengineTypeKey,
  onChangeId,
}: {
  wengineId: string
  wengineTypeKey: SpecialtyKey
  onChangeId: (id: string) => void
}) {
  const { t } = useTranslation('page_characters')
  const [onOpen, dialog] = useSwapDialog({
    wengineId,
    wengineTypeKey,
    onChangeId,
  })
  return (
    <>
      <Button
        {...gearSlotAttribute('wengine')}
        color="info"
        onClick={onOpen}
        startIcon={<SwapHorizIcon />}
      >
        {t('tabEquip.swapWengine')}
      </Button>
      {dialog}
    </>
  )
}
