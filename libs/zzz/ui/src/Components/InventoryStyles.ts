import { styled } from '@mui/material'
import { LocationOptionsProvider } from '../Character/LocationAutocomplete'

// The location provider is also the shared style root in duplicate review.
// Keeping heights here aligns row CSS with the virtual grid's measurements.
export const DISC_ROW_CARD_HEIGHT_PX = 176
export const WENGINE_ROW_CARD_HEIGHT_PX = 148

export const InventoryStyles = styled(LocationOptionsProvider)(({ theme }) => ({
  '& li[aria-posinset]': { contain: 'layout style' },

  '& .inventory-card': {
    boxSizing: 'border-box',
    overflow: 'hidden',
    color: theme.palette.text.primary,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.contentDark.main,
    border: `${theme.spacing(0.5)} solid ${theme.palette.contentDark.light}`,
    padding: 8,
    display: 'grid',
    '&.rankS': { '--rank-color': theme.palette.rankS.main },
    '&.rankA': { '--rank-color': theme.palette.rankA.main },
    '&.rankB': { '--rank-color': theme.palette.rankB.main },
    '& .art': {
      position: 'relative',
      borderRadius: '50%',
      border: '3px solid var(--rank-color)',
      overflow: 'hidden',
    },
    '& .art img': { width: '100%', height: '100%', display: 'block' },
    '& .level': {
      position: 'absolute',
      borderRadius: 999,
      backgroundColor: 'rgba(0,0,0,0.85)',
      fontSize: 12,
      fontWeight: 700,
      lineHeight: '18px',
    },
    '& .details': { display: 'flex', flexDirection: 'column', minWidth: 0 },
    '& .name': {
      ...theme.typography.subtitle2,
      fontWeight: 'bold',
      color: 'inherit',
      background: 'none',
      border: 0,
      padding: 0,
      cursor: 'help',
    },
  },
  '& .disc-row': {
    height: DISC_ROW_CARD_HEIGHT_PX,
    gridTemplateColumns: '56px minmax(0, 1fr)',
    gridTemplateRows: '56px 1fr auto',
    gap: '6px 8px',

    '& .level': {
      left: '50%',
      bottom: 2,
      transform: 'translateX(-50%)',
      padding: '0 8px',
    },
    '& .details': { justifyContent: 'center' },
    '& .name, & .main': {
      ...theme.typography.subtitle2,
      display: 'flex',
      alignItems: 'baseline',
      gap: 6,
      fontWeight: 'bold',
    },
    '& .name > span, & .main > span:first-of-type': {
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    '& .name small': {
      ...theme.typography.caption,
      color: theme.palette.text.secondary,
      flexShrink: 0,
      marginLeft: 'auto',
    },
    '& .rank': {
      color: 'var(--rank-color)',
      flexShrink: 0,
    },
    '& .main': {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      fontVariantNumeric: 'tabular-nums',
      color: 'var(--rank-color)',
    },
    '& .substats': {
      ...theme.typography.body2,
      margin: 0,
      gridColumn: '1 / -1',
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      columnGap: 16,
      alignContent: 'start',
      fontWeight: 500,
      fontVariantNumeric: 'tabular-nums',
    },
    '& .substats > div': {
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      minWidth: 0,
    },
    '& dt': {
      ...theme.typography.caption,
      color: theme.palette.text.secondary,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    },
    '& dd': { margin: 0, marginLeft: 'auto', whiteSpace: 'nowrap' },
    '& .upgrades': {
      marginLeft: 4,
      fontSize: 12,
      color: theme.palette.warning.main,
    },
  },
  '& .wengine-row': {
    height: WENGINE_ROW_CARD_HEIGHT_PX,
    gridTemplateColumns: '80px minmax(0, 1fr)',
    gridTemplateRows: '80px 1fr',
    columnGap: 8,

    '& .art': {
      backgroundColor: theme.palette.contentLight.main,
      display: 'flex',
      justifyContent: 'center',
    },
    '& .level': { padding: '0 4px' },
    '& .name': {
      lineHeight: '20px',
      textAlign: 'left',
      // Ellipsize the start to preserve the distinguishing suffix.
      direction: 'rtl',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    },
    '& .meta, & .stat': {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      height: 20,
    },
    '& .meta': {
      ...theme.typography.caption,
      color: theme.palette.text.secondary,
    },
    '& .meta strong': { fontSize: 14 },
    '& .specialty': { width: '1.5em', height: '1.5em' },
    '& .phase': { marginLeft: 'auto' },
    '& .phaseIcon': {
      height: 16,
      width: 44,
      flexShrink: 0,
      objectFit: 'contain',
    },
    '& .stat': {
      ...theme.typography.body2,
      fontWeight: 500,
      fontVariantNumeric: 'tabular-nums',
    },
    '& .stat > span:first-of-type': {
      flexGrow: 1,
      minWidth: 0,
      overflow: 'hidden',
      whiteSpace: 'nowrap',
    },
    '& .meta strong, & .stat.main': {
      fontWeight: 'bold',
      color: 'var(--rank-color)',
    },
  },
  '& .inventory-actions': {
    '& > button > svg': { width: '1.25rem', height: '1.25rem' },
    marginTop: 'auto',
    display: 'flex',
    alignItems: 'center',
    gridColumn: '1 / -1',
    gap: 4,
    '& > div': { flexGrow: 1, minWidth: 0 },
    '@media (any-pointer: coarse)': {
      gap: 8,
      '& > button': { width: 44, height: 44 },
      '& .idle-location, & .MuiInputBase-root': { minHeight: 44 },
    },
    '& > button': {
      background: 'none',
      border: 0,
      padding: 5,
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      cursor: 'pointer',
      color: theme.palette.action.active,
      '&[aria-pressed=true]': { color: theme.palette.warning.main },
      '&:hover': { backgroundColor: theme.palette.action.hover },
      '&.edit': {
        backgroundColor: theme.palette.info.main,
        color: theme.palette.info.contrastText,
        '&:hover': { backgroundColor: theme.palette.info.dark },
      },
      '&:focus-visible': { outline: '2px solid currentColor' },
      '&:disabled': {
        opacity: theme.palette.action.disabledOpacity,
        cursor: 'default',
      },
    },
  },
}))
