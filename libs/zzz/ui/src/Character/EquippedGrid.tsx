import { ImgIcon } from '@genshin-optimizer/common/ui'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDisc,
  useDiscs,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import { Button, Grid, Stack, Tooltip } from '@mui/material'
import {
  type ComponentProps,
  memo,
  Suspense,
  useCallback,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  DiscCardObj,
  DiscEditor,
  DiscEditorSnackbarProvider,
  DiscSwapModal,
} from '../Disc'
import { gearSlotAttribute, useGearMoves } from '../GearMove'
import { WengineCardObj, WengineSwapModal } from '../Wengine'
import { WengineEditor } from '../Wengine/lazy'

export function EquippedGrid() {
  const { key, equippedDiscs, equippedWengine } = useCharacterContext()!
  const { equip } = useGearMoves()
  const discs = useDiscs(equippedDiscs)
  const wengine = useWengine(equippedWengine)
  const [discIdToEdit, setDiscIdToEdit] = useState<string>()
  const [editWengineId, setEditWengineId] = useState('')
  const disc = useDisc(discIdToEdit)
  const closeDisc = () => setDiscIdToEdit(undefined)
  const setDisc = useCallback(
    (slotKey: DiscSlotKey, id: string | null) => equip(key, slotKey, id),
    [key, equip]
  )
  const engine = {
    wengineId: wengine?.id ?? '',
    wengineTypeKey: getCharacterMeta(key).specialty,
    onChangeId: (id: string) => equip(key, 'wengine', id),
  }

  return (
    <DiscEditorSnackbarProvider>
      <Suspense fallback={null}>
        {editWengineId && (
          <WengineEditor
            wengineId={editWengineId}
            footer
            onClose={() => setEditWengineId('')}
            extraButtons={<SwapButton target={engine} editor />}
          />
        )}
      </Suspense>
      {disc && (
        <DiscEditor
          disc={disc}
          show
          onClose={closeDisc}
          cancelEdit={closeDisc}
        />
      )}
      <Stack spacing={2}>
        {wengine ? (
          <WengineCardObj
            wengine={wengine}
            onEdit={() => setEditWengineId(wengine.id)}
            extraButtons={<SwapButton target={engine} />}
          />
        ) : (
          <SwapButton target={engine} />
        )}
        <Grid columns={{ xs: 1, sm: 2, lg: 3 }} container spacing={1}>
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
      </Stack>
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
  const swap = (
    <SwapButton
      target={{
        disc,
        slotKey,
        onChangeId: (id: string | null) => setDisc(slotKey, id),
      }}
    />
  )
  return (
    <Grid size={1}>
      {disc ? (
        <DiscCardObj
          disc={disc}
          extraButtons={swap}
          onEdit={() => onEdit(disc.id)}
        />
      ) : (
        swap
      )}
    </Grid>
  )
})

type SwapTarget =
  | Omit<ComponentProps<typeof WengineSwapModal>, 'show' | 'onClose'>
  | Omit<ComponentProps<typeof DiscSwapModal>, 'show' | 'onClose'>

function SwapButton({
  target,
  editor,
}: {
  target: SwapTarget
  editor?: boolean
}) {
  const { t } = useTranslation('page_characters')
  // Mount on first use and keep this slot's filters across closes.
  const [show, setShow] = useState<boolean>()
  const onClose = () => setShow(false)
  const isDisc = 'slotKey' in target
  const equipped = isDisc ? target.disc : target.wengineId
  const button = {
    ...gearSlotAttribute(isDisc ? target.slotKey : 'wengine'),
    onClick: () => setShow(true),
    color: 'info',
  } as const
  const swapLabel = isDisc
    ? t('tabEquip.swapDisc', { slotKey: target.slotKey })
    : t('tabEquip.swapWengine')
  return (
    <>
      {editor ? (
        <Button {...button} startIcon={<SwapHorizIcon />}>
          {swapLabel}
        </Button>
      ) : equipped ? (
        <Tooltip title={swapLabel} placement="top" arrow>
          <Button {...button} size="small">
            <SwapHorizIcon />
          </Button>
        </Tooltip>
      ) : (
        <Button
          {...button}
          fullWidth
          startIcon={
            isDisc ? undefined : (
              <ImgIcon src={specialtyDefIcon(target.wengineTypeKey)} />
            )
          }
          sx={{
            minHeight: 56,
            height: isDisc ? '100%' : undefined,
            color: 'common.black',
          }}
        >
          {isDisc
            ? t('tabEquip.chooseDisc', { slotKey: target.slotKey })
            : t('tabEquip.chooseWengine')}
        </Button>
      )}
      {show !== undefined && (
        <Suspense fallback={null}>
          {isDisc ? (
            <DiscSwapModal {...target} show={show} onClose={onClose} />
          ) : (
            <WengineSwapModal {...target} show={show} onClose={onClose} />
          )}
        </Suspense>
      )}
    </>
  )
}
