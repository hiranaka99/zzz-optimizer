import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider, Typography } from '@mui/material'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { type ReactNode, useMemo, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  type ChooseActions,
  type SearchableItem,
  SearchableList,
  SearchableOption,
  useSearchQuery,
} from './SearchableList'

type Item = {
  id: string
  label: string
  group: string
  selected?: boolean
}

const sampleItems: readonly Item[] = [
  { id: 'a1', label: 'Alpha One', group: 'Alpha' },
  { id: 'a2', label: 'Alpha Two', group: 'Alpha' },
  { id: 'b1', label: 'Beta One', group: 'Beta', selected: true },
  { id: 'b2', label: 'Beta Two', group: 'Beta' },
]

function Harness({
  items = sampleItems,
  defaultActive = 'first',
  pending = false,
  beforeSearch,
  disabledNotice,
  onChoose = () => {},
  resetCursorKey,
  preserveScrollKey,
}: {
  items?: readonly Item[]
  defaultActive?: 'first' | 'selected'
  pending?: boolean
  beforeSearch?: ReactNode
  disabledNotice?: string
  onChoose?: (item: Item, actions: ChooseActions) => void
  resetCursorKey?: unknown
  preserveScrollKey?: unknown
}) {
  const searchState = useSearchQuery()
  const { terms } = searchState
  const sections = useMemo(() => {
    const matching = items.filter((item) =>
      terms.every((term) => item.label.toLocaleLowerCase().includes(term))
    )
    const grouped: {
      id: string
      title: string
      beforeItems?: ReactNode
      items: SearchableItem<Item>[]
    }[] = []
    for (const item of matching) {
      const entry = { key: item.id, value: item, selected: item.selected }
      const last = grouped[grouped.length - 1]
      if (last?.id === item.group) last.items.push(entry)
      else
        grouped.push({
          id: item.group,
          title: item.group,
          beforeItems:
            disabledNotice && item.group === 'Alpha' ? (
              <SearchableOption disabled>{disabledNotice}</SearchableOption>
            ) : undefined,
          items: [entry],
        })
    }
    return grouped
  }, [items, terms, disabledNotice])

  return (
    <ThemeProvider theme={theme}>
      <SearchableList
        search={searchState}
        sections={sections}
        searchLabel="Search items"
        clearSearchLabel="Clear search"
        listLabel="Items"
        beforeSearch={beforeSearch}
        defaultActive={defaultActive}
        pending={pending}
        resetCursorKey={resetCursorKey}
        preserveScrollKey={preserveScrollKey}
        status={
          !sections.length && (
            <Typography role="status">No matching items.</Typography>
          )
        }
        onChoose={onChoose}
        renderItem={({ item, id, active, selected, choose }) => (
          <SearchableOption
            id={id}
            selected={selected}
            active={active}
            onChoose={choose}
          >
            {item.label}
          </SearchableOption>
        )}
      />
    </ThemeProvider>
  )
}

function FilterableHarness() {
  const [filter, setFilter] = useState('all')
  const filtered =
    filter === 'all'
      ? sampleItems
      : sampleItems.filter((item) => item.group === filter)
  return (
    <Harness
      items={filtered}
      defaultActive="selected"
      resetCursorKey={filter}
      beforeSearch={
        <select
          aria-label="Group"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="all">All</option>
          <option value="Alpha">Alpha</option>
          <option value="Beta">Beta</option>
        </select>
      }
    />
  )
}

function ExpandableHarness() {
  const [expanded, setExpanded] = useState(false)
  const items: readonly Item[] = expanded
    ? sampleItems
    : [sampleItems[0], { id: 'more', label: 'Show more', group: 'Alpha' }]
  return (
    <Harness
      items={items}
      onChoose={(item, { setActiveKey }) => {
        if (item.id === 'more') {
          setExpanded(true)
          setActiveKey('a2')
        }
      }}
    />
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

const combobox = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: 'Search items' })
const listbox = () => screen.getByRole('listbox', { name: 'Items' })
const options = () => within(listbox()).queryAllByRole('option')

describe('SearchableList', () => {
  it('wires combobox, listbox, group, and option ARIA attributes', () => {
    render(<Harness disabledNotice="Coming soon" />)

    const input = combobox()
    const list = listbox()
    expect(document.activeElement).toBe(input)
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe(list.id)
    expect(input.getAttribute('aria-autocomplete')).toBe('list')

    const groups = within(list).getAllByRole('group')
    expect(
      groups.map(
        (group) =>
          document.getElementById(group.getAttribute('aria-labelledby')!)
            ?.textContent
      )
    ).toEqual(['Alpha', 'Beta'])

    const allOptions = options()
    expect(allOptions[0].textContent).toBe('Coming soon')
    expect(allOptions[0].getAttribute('aria-disabled')).toBe('true')
    expect(allOptions[0].getAttribute('aria-selected')).toBe('false')
    expect(allOptions[0].id).toBe('')

    // First selectable option is active by default, skipping disabled rows
    expect(input.getAttribute('aria-activedescendant')).toBe(allOptions[1].id)
    expect(allOptions[1].getAttribute('data-active')).toBe('true')
    expect(allOptions[3].getAttribute('aria-selected')).toBe('true')
  })

  it('navigates with ArrowDown, ArrowUp, Home, End, and selects with Enter', () => {
    const chosen: string[] = []
    render(<Harness onChoose={(item) => chosen.push(item.id)} />)

    const input = combobox()
    const rows = options()
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[0].id)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[1].id)

    fireEvent.keyDown(input, { key: 'End' })
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[3].id)

    // Wraps from last back to first
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[0].id)

    // Wraps from first back to last
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[3].id)

    fireEvent.keyDown(input, { key: 'Home' })
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[0].id)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(chosen).toEqual(['a2'])

    // Unhandled keys are not prevented so outer dialogs can handle Escape
    const escapeEvent = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    })
    input.dispatchEvent(escapeEvent)
    expect(escapeEvent.defaultPrevented).toBe(false)
  })

  it('ignores keyboard navigation during IME composition or while pending', () => {
    const onChoose = vi.fn()
    const { rerender } = render(<Harness onChoose={onChoose} pending />)
    const input = combobox()
    const rows = options()

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[0].id)
    expect(onChoose).not.toHaveBeenCalled()

    rerender(<Harness onChoose={onChoose} pending={false} />)
    const composing = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    })
    Object.defineProperty(composing, 'isComposing', { value: true })
    input.dispatchEvent(composing)
    expect(onChoose).not.toHaveBeenCalled()
  })

  it('filters by multi-word search, shows empty status, and clears back to the input', () => {
    const onChoose = vi.fn()
    render(<Harness onChoose={onChoose} />)

    const input = combobox()
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()

    fireEvent.change(input, { target: { value: '  TWO  beta ' } })
    expect(options().map((el) => el.textContent)).toEqual(['Beta Two'])
    expect(input.getAttribute('aria-activedescendant')).toBe(options()[0].id)

    // Empty state omits aria-activedescendant and ignores Enter
    fireEvent.change(input, { target: { value: 'missing' } })
    expect(options()).toHaveLength(0)
    expect(screen.getByRole('status').textContent).toBe('No matching items.')
    expect(input.getAttribute('aria-activedescendant')).toBeNull()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onChoose).not.toHaveBeenCalled()

    // Clear button resets query and returns focus to the combobox
    const clear = screen.getByRole('button', { name: 'Clear search' })
    clear.focus()
    fireEvent.click(clear)
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
    expect(options()).toHaveLength(4)
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()
  })

  it('defaults active row to selected when defaultActive="selected" and resets cursor on resetCursorKey', () => {
    render(<FilterableHarness />)
    const input = combobox()
    // Beta One (index 2) is selected, so it starts active
    expect(input.getAttribute('aria-activedescendant')).toBe(options()[2].id)

    // Move keyboard cursor to Beta Two (index 3), then change group filter
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input.getAttribute('aria-activedescendant')).toBe(options()[3].id)

    // Switching to Beta resets the cursor back to selected (Beta One, now index 0)
    fireEvent.change(screen.getByRole('combobox', { name: 'Group' }), {
      target: { value: 'Beta' },
    })
    expect(input.getAttribute('aria-activedescendant')).toBe(options()[0].id)
    expect(options()[0].textContent).toBe('Beta One')

    // Switching to Alpha (no selected item) falls back to the first option
    fireEvent.change(screen.getByRole('combobox', { name: 'Group' }), {
      target: { value: 'Alpha' },
    })
    expect(input.getAttribute('aria-activedescendant')).toBe(options()[0].id)
    expect(options()[0].textContent).toBe('Alpha One')
  })

  it('lets onChoose move the active row via setActiveKey when unfolding', () => {
    render(<ExpandableHarness />)
    const input = combobox()
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })

    const rows = options()
    expect(rows).toHaveLength(4)
    expect(input.getAttribute('aria-activedescendant')).toBe(rows[1].id)
    expect(rows[1].textContent).toBe('Alpha Two')
  })

  it('scrolls the active row into view unless preserveScrollKey changed while scrolled', () => {
    Element.prototype.scrollIntoView ??= () => {}
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')

    const firstSections = sampleItems.slice(2)
    const { rerender } = render(
      <Harness items={firstSections} preserveScrollKey={firstSections} />
    )
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
    expect(scroll.mock.contexts[0]).toBe(options()[0])

    // Simulate user scrolling down, then new sections arriving above
    scroll.mockClear()
    Object.defineProperty(listbox(), 'scrollTop', {
      value: 120,
      configurable: true,
    })
    rerender(<Harness items={sampleItems} preserveScrollKey={sampleItems} />)
    expect(scroll).not.toHaveBeenCalled()

    // Keyboard navigation still scrolls the newly active row into view
    fireEvent.keyDown(combobox(), { key: 'End' })
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll.mock.contexts[0]).toBe(options()[3])
  })

  it('keeps focus in the search input on mouseDown and ignores clicks on disabled options', () => {
    const onChoose = vi.fn()
    render(<Harness disabledNotice="Disabled row" onChoose={onChoose} />)

    const rows = options()
    const disabledMouseDown = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    })
    rows[0].dispatchEvent(disabledMouseDown)
    expect(disabledMouseDown.defaultPrevented).toBe(true)

    fireEvent.click(rows[0])
    expect(onChoose).not.toHaveBeenCalled()

    const optionMouseDown = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    })
    rows[1].dispatchEvent(optionMouseDown)
    expect(optionMouseDown.defaultPrevented).toBe(true)

    fireEvent.click(rows[1])
    expect(onChoose).toHaveBeenCalledTimes(1)
    expect(onChoose.mock.calls[0][0]).toEqual(sampleItems[0])
  })
})
