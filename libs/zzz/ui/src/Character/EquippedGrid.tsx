import { useBoolState } from '@genshin-optimizer/common/react-util'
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
import { memo, Suspense, useCallback, useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DiscCardObj,
  DiscEditor,
  DiscEditorSnackbarProvider,
  DiscSwapModal,
} from '../Disc'
import { WengineCardObj, WengineEditor, WengineSwapModal } from '../Wengine'

const columns = {
  xs: 1,
  sm: 2,
  md: 2,
  lg: 3,
  xl: 3,
} as const
type EquippedGridProps = {
  // set undefined to unequip
  setWengine: (id: string | undefined) => void
  // set null to unequip
  setDisc: (slotKey: DiscSlotKey, id: string | null) => void
}

export function EquippedGrid({ setWengine, setDisc }: EquippedGridProps) {
  const character = useContext(CharacterContext)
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
  setDisc: EquippedGridProps['setDisc']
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
  const [show, onOpen, onClose] = useBoolState()
  const { t } = useTranslation('page_characters')
  return (
    <>
      <Button
        fullWidth
        onClick={onOpen}
        color="info"
        startIcon={<ImgIcon src={specialtyDefIcon(wengineTypeKey)} />}
        sx={{ minHeight: 56, color: 'common.black' }}
      >
        {t('tabEquip.chooseWengine')}
      </Button>
      <WengineSwapModal
        wengineId={wengineId}
        wengineTypeKey={wengineTypeKey}
        show={show}
        onClose={onClose}
        onChangeId={onChangeId}
      />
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
  const [show, onOpen, onClose] = useBoolState()
  const { t } = useTranslation('page_characters')
  return (
    <>
      <Button
        fullWidth
        onClick={onOpen}
        color="info"
        sx={{ minHeight: 56, height: '100%', color: 'common.black' }}
      >
        {t('tabEquip.chooseDisc', { slotKey })}
      </Button>
      <DiscSwapModal
        disc={undefined}
        slotKey={slotKey}
        show={show}
        onClose={onClose}
        onChangeId={onChangeId}
      />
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
  const [show, onOpen, onClose] = useBoolState()
  return (
    <>
      <Tooltip
        title={t('tabEquip.swapDisc', { slotKey })}
        placement="top"
        arrow
      >
        <Button color="info" size="small" onClick={onOpen}>
          <SwapHorizIcon />
        </Button>
      </Tooltip>
      <DiscSwapModal
        disc={disc}
        slotKey={slotKey}
        show={show}
        onClose={onClose}
        onChangeId={onChangeId}
      />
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

  const [show, onOpen, onClose] = useBoolState()
  return (
    <>
      <Tooltip title={t('tabEquip.swapWengine')} placement="top" arrow>
        <Button color="info" size="small" onClick={onOpen}>
          <SwapHorizIcon />
        </Button>
      </Tooltip>
      <WengineSwapModal
        wengineId={wengineId}
        wengineTypeKey={wengineTypeKey}
        onChangeId={onChangeId}
        show={show}
        onClose={onClose}
      />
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
  const [show, onOpen, onClose] = useBoolState()
  return (
    <>
      <Button color="info" onClick={onOpen} startIcon={<SwapHorizIcon />}>
        {t('tabEquip.swapWengine')}
      </Button>
      <WengineSwapModal
        wengineId={wengineId}
        wengineTypeKey={wengineTypeKey}
        onChangeId={onChangeId}
        show={show}
        onClose={onClose}
      />
    </>
  )
}
