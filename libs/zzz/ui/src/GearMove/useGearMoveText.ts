import type { LocationKey } from '@genshin-optimizer/zzz/consts'
import { type Equipment, isDisc } from '@genshin-optimizer/zzz/db'
import { useTranslation } from 'react-i18next'
import type { GearKind, GearMove, GearNotice } from './useGearMove'

const shared = ['ui', 'charNames_gen', 'common']
const namespaces = {
  discs: ['disc', 'discNames_gen', ...shared],
  wengines: ['page_wengine', 'wengineNames_gen', ...shared],
}

export const noticeSeverity = ({
  result,
}: GearNotice): 'success' | 'warning' | 'error' =>
  result === 'failed' ? 'error' : result === 'stale' ? 'warning' : 'success'

/** The words for moved gear, the same for both kinds and on every page. */
export function useGearMoveText(kind: GearKind) {
  const { t } = useTranslation(namespaces[kind])
  const ownerText = (owner: LocationKey) =>
    owner ? t(`charNames_gen:${owner}`) : t('common:inventory')
  const pieceText = (piece: Equipment) =>
    isDisc(piece)
      ? t('disc:move.piece', {
          set: t(`discNames_gen:${piece.setKey}`),
          slot: piece.slotKey,
          level: piece.level,
        })
      : t(`wengineNames_gen:${piece.key}`)
  const pieceMoved = (piece: Equipment, from: LocationKey) =>
    t(from ? 'ui:gearMove.movedFrom' : 'ui:gearMove.moved', {
      piece: pieceText(piece),
      from: ownerText(from),
      owner: ownerText(piece.location),
    })

  /** What the Agent who lost the piece has now, or where the replaced piece went. */
  function consequence({ from, moved, displaced }: GearMove) {
    if (!from) return displaced && pieceMoved(displaced, '')
    const agent = ownerText(from)
    if (displaced)
      return t('ui:gearMove.nowHas', { agent, piece: pieceText(displaced) })
    return isDisc(moved)
      ? t('disc:move.emptySlot', { agent, slot: moved.slotKey })
      : t('page_wengine:move.emptySlot', { agent })
  }
  const lines = ({ move, result }: GearNotice) =>
    move
      ? [pieceMoved(move.moved, move.from), consequence(move)].filter(
          (line) => line !== undefined
        )
      : [
          t(
            kind === 'discs'
              ? `disc:move.${result}`
              : `page_wengine:move.${result}`
          ),
        ]
  return { lines, consequence, ownerText }
}
