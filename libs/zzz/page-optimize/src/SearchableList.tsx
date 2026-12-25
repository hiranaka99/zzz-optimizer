import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  IconButton,
  InputAdornment,
  type SxProps,
  TextField,
  type Theme,
} from '@mui/material'
import {
  Fragment,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'

export type SearchQuery = {
  query: string
  setQuery: (value: string) => void
  /** Trimmed, lowercased, and deferred so typing stays responsive. */
  search: string
  /** Whitespace-separated terms of `search` (empty when `search` is empty). */
  terms: readonly string[]
  /** True while the deferred search has not caught up with the input. */
  pending: boolean
}

export function useSearchQuery(): SearchQuery {
  const [query, setQuery] = useState('')
  const normalized = query.trim().toLocaleLowerCase()
  // Typing stays responsive while large lists follow.
  const search = useDeferredValue(normalized)
  const terms = useMemo(() => (search ? search.split(/\s+/) : []), [search])
  return {
    query,
    setQuery,
    search,
    terms,
    pending: search !== normalized,
  }
}

export type SearchableItem<T> = {
  /** Unique across the whole list; keeps the active row stable across updates. */
  key: string
  value: T
  selected?: boolean
}

export type SearchableSection<T> = {
  id: string
  title: string
  items: readonly SearchableItem<T>[]
  /** Non-selectable rows rendered above `items`, e.g. disabled notices. */
  beforeItems?: ReactNode
}

export type SearchableItemRenderProps<T> = {
  item: T
  id: string
  active: boolean
  selected: boolean
  choose: () => void
}

export type ChooseActions = {
  /** Move the active highlight to another item key (e.g. after unfolding a section). */
  setActiveKey: (key: string | undefined) => void
}

const baseListSx = {
  overflowY: 'auto',
  '& [role="option"]': {
    minHeight: 44,
    py: 1,
    px: 1.5,
    cursor: 'pointer',
    // Clear the sticky heading when keys move up the list
    scrollMarginTop: 32,
    overflowWrap: 'anywhere',
    '&:hover': { bgcolor: 'action.hover' },
    '&[aria-disabled="true"]': { cursor: 'default', bgcolor: 'transparent' },
    '&[data-active]': {
      outline: '2px solid currentColor',
      outlineOffset: -2,
    },
  },
} as const

const sectionHeadingSx = {
  position: 'sticky',
  top: 0,
  zIndex: 1,
  px: 1.5,
  lineHeight: '32px',
  fontSize: '0.8125rem',
  fontWeight: 700,
  color: 'text.secondary',
  bgcolor: 'contentNormal.main',
} as const

/** One option row inside a `SearchableList`. Keeps focus in the combobox. */
export function SearchableOption({
  id,
  selected = false,
  active = false,
  disabled = false,
  onChoose,
  children,
  ...aria
}: {
  id?: string
  selected?: boolean
  active?: boolean
  disabled?: boolean
  onChoose?: () => void
  children: ReactNode
} & Pick<
  HTMLAttributes<HTMLDivElement>,
  'aria-labelledby' | 'aria-describedby'
>) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: The combobox owns focus and handles keyboard selection via aria-activedescendant.
    <div
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={selected}
      aria-disabled={disabled || undefined}
      data-active={active || undefined}
      // Keep the focus in the search field.
      onMouseDown={(event) => event.preventDefault()}
      onClick={disabled ? undefined : onChoose}
      {...aria}
    >
      {children}
    </div>
  )
}

/**
 * Searchable grouped listbox with combobox ARIA attributes, keyboard
 * navigation (ArrowUp/ArrowDown/Home/End/Enter), sticky section headings,
 * clear-search button, and active-row scrolling.
 */
export function SearchableList<T>({
  search,
  sections,
  searchLabel,
  clearSearchLabel,
  listLabel,
  beforeSearch,
  status,
  defaultActive = 'first',
  pending = false,
  resetCursorKey,
  preserveScrollKey,
  listRef,
  listSx,
  onChoose,
  renderItem,
}: {
  search: SearchQuery
  sections: readonly SearchableSection<T>[]
  searchLabel: string
  clearSearchLabel: string
  listLabel: string
  /** Optional filter control placed beside the search field. */
  beforeSearch?: ReactNode
  /** Optional status or notice rendered between the search bar and the list. */
  status?: ReactNode
  /** Which row is active before the user moves with the keyboard. */
  defaultActive?: 'first' | 'selected'
  /** Extra pending flag (in addition to `search.pending`) that defers keyboard actions and scrolling. */
  pending?: boolean
  /** Changing this value clears any keyboard cursor so the default active row takes over. */
  resetCursorKey?: unknown
  /** When this reference changes while the list is already scrolled, avoid scrolling back to the active row. */
  preserveScrollKey?: unknown
  listRef?: Ref<HTMLDivElement>
  listSx?: SxProps<Theme>
  onChoose: (item: T, actions: ChooseActions) => void
  renderItem: (props: SearchableItemRenderProps<T>) => ReactNode
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement | null>(null)
  const setListRef = useCallback(
    (node: HTMLDivElement | null) => {
      list.current = node
      if (typeof listRef === 'function') listRef(node)
      else if (listRef) listRef.current = node
    },
    [listRef]
  )
  const [cursorState, setCursorState] = useState<{
    key: string
    resetKey: unknown
  }>()
  const cursor =
    cursorState && cursorState.resetKey === resetCursorKey
      ? cursorState.key
      : undefined
  const setCursor = useCallback(
    (key: string | undefined) =>
      setCursorState(
        key === undefined ? undefined : { key, resetKey: resetCursorKey }
      ),
    [resetCursorKey]
  )

  const rows = useMemo(() => sections.flatMap(({ items }) => items), [sections])
  const active =
    rows.find((row) => row.key === cursor) ??
    (defaultActive === 'selected'
      ? rows.find((row) => row.selected)
      : undefined) ??
    rows[0]
  const activeId = active ? `${id}-option-${active.key}` : undefined
  const isPending = search.pending || pending
  const choose = (item: T) => onChoose(item, { setActiveKey: setCursor })

  const scrolledFor = useRef(preserveScrollKey)
  useEffect(() => {
    const arrived = scrolledFor.current !== preserveScrollKey
    scrolledFor.current = preserveScrollKey
    if (isPending || (arrived && list.current?.scrollTop)) return
    if (activeId)
      document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' })
  }, [activeId, isPending, preserveScrollKey, sections])

  const searchField = (
    <TextField
      inputRef={input}
      autoFocus
      size="small"
      fullWidth
      label={searchLabel}
      // Room for the floating label when not inside the search grid
      sx={beforeSearch ? undefined : { mt: 0.75 }}
      value={search.query}
      onChange={(event) => {
        search.setQuery(event.target.value)
        setCursor(undefined)
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || !active || isPending) return
        const last = rows.length - 1
        const index = rows.indexOf(active)
        const next = {
          Home: 0,
          End: last,
          ArrowDown: index === last ? 0 : index + 1,
          ArrowUp: index === 0 ? last : index - 1,
        }[event.key]
        if (event.key === 'Enter') {
          event.preventDefault()
          choose(active.value)
        } else if (next !== undefined) {
          event.preventDefault()
          setCursor(rows[next].key)
        }
      }}
      slotProps={{
        input: {
          endAdornment: search.query && (
            <InputAdornment position="end">
              <IconButton
                size="small"
                edge="end"
                aria-label={clearSearchLabel}
                onClick={() => {
                  search.setQuery('')
                  setCursor(undefined)
                  input.current?.focus()
                }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </InputAdornment>
          ),
        },
        htmlInput: {
          role: 'combobox',
          'aria-expanded': true,
          'aria-controls': id,
          'aria-autocomplete': 'list',
          'aria-activedescendant': activeId,
        },
      }}
    />
  )

  return (
    <>
      {beforeSearch ? (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'minmax(0, 1fr) minmax(0, 1.3fr)',
            },
            gap: 1.5,
            py: 1,
          }}
        >
          {beforeSearch}
          {searchField}
        </Box>
      ) : (
        searchField
      )}
      {status}
      <Box
        ref={setListRef}
        id={id}
        role="listbox"
        aria-label={listLabel}
        sx={[
          baseListSx,
          ...(Array.isArray(listSx) ? listSx : listSx ? [listSx] : []),
        ]}
      >
        {sections.map(({ id: sectionId, title, beforeItems, items }) => (
          <Box
            key={sectionId}
            role="group"
            aria-labelledby={`${id}-section-${sectionId}`}
          >
            <Box
              id={`${id}-section-${sectionId}`}
              role="presentation"
              sx={sectionHeadingSx}
            >
              {title}
            </Box>
            {beforeItems}
            {items.map((item) => {
              const itemId = `${id}-option-${item.key}`
              return (
                <Fragment key={item.key}>
                  {renderItem({
                    item: item.value,
                    id: itemId,
                    active: item.key === active?.key,
                    selected: !!item.selected,
                    choose: () => choose(item.value),
                  })}
                </Fragment>
              )
            })}
          </Box>
        ))}
      </Box>
    </>
  )
}
