---
name: Zenless Optimizer
description: A dark, tactile workbench for building Zenless Zone Zero agents from the discs you own.
colors:
  deep-ink-navy: "#0C1020"
  night-bar: "#020515"
  footer-ink: "#0C0F1A"
  slate-card: "#1B263B"
  slate-card-rim: "#323C4F"
  sunken-slate: "#172032"
  raised-slate: "#2A364D"
  zzz-slate: "#2B364D"
  cobalt: "#1E78C8"
  cobalt-deep: "#1966AA"
  header-indigo: "#324599"
  header-shade: "#191C2B"
  teal-action: "#17A2B8"
  toggle-green: "#46A046"
  toggle-green-deep: "#3B883B"
  steel-grey: "#6C757D"
  steel-grey-deep: "#5C636A"
  alert-red: "#C83C3C"
  amber-warning: "#FFC107"
  text-primary: "rgba(255,255,255,0.9)"
  text-secondary: "rgba(255,255,255,0.7)"
  text-muted: "#777B8E"
  text-bright: "#E9EBF5"
  element-fire: "#FF5623"
  element-ice: "#95EAE9"
  element-electric: "#0177FF"
  element-frost: "#719EF8"
  element-physical: "#EDCC2C"
  element-ether: "#FE427E"
  element-wind: "#74A4FF"
  element-lumiflux: "#FE9AC9"
  rank-s: "#FF9100"
  rank-a: "#E900FF"
  rank-b: "#14A9FE"
  mindscape-on: "#22D7C1"
  mindscape-off: "#5D5D5D"
typography:
  headline:
    fontFamily: "Inter, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 400
    lineHeight: 1.235
    letterSpacing: "0.00735em"
  title:
    fontFamily: "Inter, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.334
  subtitle:
    fontFamily: "Inter, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 500
    lineHeight: 1.6
    letterSpacing: "0.0075em"
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.00938em"
  body-small:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: "0.01071em"
  label:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.75
    letterSpacing: "0.02857em"
  label-small:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.75
    letterSpacing: "0.02857em"
  caption:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.66
    letterSpacing: "0.03333em"
rounded:
  inline: "4px"
  tile: "12px"
  pill: "20px"
  circle: "50%"
spacing:
  xxs: "4px"
  xs: "8px"
  sm: "16px"
  md: "24px"
components:
  button-primary:
    backgroundColor: "{colors.cobalt}"
    textColor: "#FFFFFF"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 16px"
  button-primary-hover:
    backgroundColor: "{colors.cobalt-deep}"
  button-primary-small:
    backgroundColor: "{colors.cobalt}"
    textColor: "#FFFFFF"
    typography: "{typography.label-small}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  button-inspect:
    backgroundColor: "{colors.teal-action}"
    textColor: "#FFFFFF"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 16px"
  button-destructive:
    backgroundColor: "{colors.alert-red}"
    textColor: "#FFFFFF"
    typography: "{typography.label-small}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  toggle-segment:
    backgroundColor: "{colors.steel-grey}"
    textColor: "#FFFFFF"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "7px"
  toggle-segment-selected:
    backgroundColor: "{colors.toggle-green}"
    textColor: "#FFFFFF"
  toggle-segment-selected-primary:
    backgroundColor: "{colors.cobalt}"
    textColor: "#FFFFFF"
  command-bar:
    backgroundColor: "rgba(12, 15, 26, 0.96)"
    textColor: "{colors.text-primary}"
    padding: "8px"
  filter-pill:
    backgroundColor: "transparent"
    textColor: "{colors.steel-grey}"
    typography: "{typography.label-small}"
    rounded: "{rounded.pill}"
    padding: "3px 9px"
  filter-pill-active:
    backgroundColor: "rgba(30, 120, 200, 0.12)"
    textColor: "{colors.cobalt}"
  chip-active-filter:
    backgroundColor: "rgba(50, 69, 153, 0.45)"
    textColor: "{colors.text-primary}"
    typography: "{typography.label-small}"
    rounded: "{rounded.pill}"
    height: "24px"
  card:
    backgroundColor: "{colors.slate-card}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.pill}"
    padding: "16px"
  card-sunken:
    backgroundColor: "{colors.sunken-slate}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.pill}"
    padding: "16px"
  row-card:
    backgroundColor: "{colors.sunken-slate}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.pill}"
    padding: "8px"
    height: "156px"
  tile-raised:
    backgroundColor: "{colors.raised-slate}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.tile}"
    padding: "16px"
  input-outlined:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "16.5px 14px"
  nav-bar:
    backgroundColor: "{colors.night-bar}"
    textColor: "{colors.text-secondary}"
    typography: "{typography.label}"
    height: "44px"
  nav-tab-active:
    textColor: "{colors.text-bright}"
  badge-status:
    backgroundColor: "{colors.toggle-green}"
    textColor: "#FFFFFF"
    rounded: "{rounded.inline}"
    padding: "0.25em 0.4em"
---

# Design System: Zenless Optimizer

## Overview

**Creative North Star: "The Proxy's Workbench"**

ZO is the bench a Proxy works at between runs. It's dark, solid and covered in parts: discs, W-Engines, agents, numbers. The shell is a quiet stack of deep navy surfaces that stays out of the way. Colour belongs to what's on the bench: element hues, rank colours, roll quality and the single action that matters on each panel. Saturated colour is meaning, never decoration.

The controls are chunky and tactile. Buttons are filled pills. Each page keeps its filters, counts, sort and Add in one sticky command bar, so the parts themselves get the rest of the window. Cards sit in a thick lighter rim so each panel reads as one object. Density comes from tight 8px rhythm and compact row cards, not from shrinking things. Players read this at a desktop between sessions, often with a screenshot of their in-game inventory next to it. Every panel should say what it holds and what you can do with it at a glance.

This is a Material UI dark theme (`libs/common/ui/src/theme`, extended by `libs/zzz/theme/src/Theme.tsx`). It has its own tonal surfaces, a 20px shape radius and Inter type. Future work extends that theme. It does not replace it with ad-hoc styles.

**Key Characteristics:**
- Quiet shell, loud data: navy neutrals for chrome, saturated game colours only where they carry game meaning or mark the primary action.
- Flat tonal layering. Depth comes from lighter surfaces and thick rims, not shadows.
- Fully rounded pill controls: filled for actions, outlined for filters, big enough to hit without aiming.
- Inter throughout, sentence case, no uppercase button labels.
- Counts and tallies are everywhere (header tabs, toggle segments, the command bar's count), so the inventory is always visible.

## Colors

A deep ink-navy shell in three tonal steps, one cobalt for primary actions, and a full set of game-semantic colours used only for game meaning.

### Primary
- **Cobalt** (`cobalt`): the default filled button, the page's Add button in the command bar, sort and dropdown controls, links, focused input outlines and slider tracks. Its state tints are Cobalt too. An active filter pill gets a 12% Cobalt wash and the current Optimize jump link a 14% one. Its hover state is **Cobalt Deep** (`cobalt-deep`).
- **Header Indigo** (`header-indigo`): the base of the active header tab's gradient, which fades into **Header Shade** (`header-shade`). The gradient runs bottom to top on the desktop bar and left to right in the mobile drawer. It is the one gradient pair in the chrome. At 45% opacity, Header Indigo also fills the active-filter chips under the command bar.

### Secondary
- **Teal Action** (`teal-action`, MUI `info`): the "open or inspect" colour inside panels. Used for Edit on disc and W-Engine cards, swap and equip buttons on the equipped grid, the Disc Set picker opener, the Optimize disc filter bar, and database import and export.
- **Toggle Green** (`toggle-green`, MUI `success`): the selected state of segmented toggles in filter panels (rarity, sub count, lock and exclusion in the More filters drawer), plus "done" badges. Its hover state is **Toggle Green Deep**.
- **Steel Grey** (`steel-grey`, MUI `secondary`): the unselected state of segmented toggles, the outline and label of idle filter pills, and low-stakes text buttons such as Duplicates and Clear all. Its hover state is **Steel Grey Deep**.

### Tertiary
- **Alert Red** (`alert-red`): destructive and reset actions only, such as Reset in the filter drawer and delete.
- **Amber Warning** (`amber-warning`): warnings.

### Game-semantic colours
These come from the game and mean exactly one thing each. Use them for icons, chips, text tints and small accents attached to that meaning. Never use them for chrome.
- **Elements:** Fire (`element-fire`), Ice (`element-ice`), Electric (`element-electric`), Frost (`element-frost`), Physical (`element-physical`), Ether (`element-ether`), Wind (`element-wind`), Lumiflux (`element-lumiflux`). Several also define a hotter `light` variant in the theme for emphasis. The Optimize command bar's character button takes the agent's element colour, which is the element fact, not decoration.
- **Ranks:** S (`rank-s`), A (`rank-a`), B (`rank-b`). Disc and W-Engine art backgrounds use rarity gradients (`.grad-S`, `.grad-A`, `.grad-B` in `apps/zzz-frontend/src/styles.scss`), which run from a muted dark corner to the rank's warm, violet or teal colour. Row cards ring their circular art in the rank colour.
- **Mindscapes:** active (`mindscape-on`) and inactive (`mindscape-off`).
- **Substat roll quality:** `roll1` to `roll6` in the common theme, running from grey through green and teal to violet.

### Neutral
- **Deep Ink Navy** (`deep-ink-navy`): page background and MUI `paper`.
- **Night Bar** (`night-bar`): the app bar, the darkest surface. It anchors the top edge.
- **Footer Ink** (`footer-ink`): the footer band. The sticky command bar uses the same colour at 96% opacity. It skips backdrop filtering to keep scrolling smooth.
- **Slate Card** (`slate-card`): the default card (`ZCard`, `CardThemed`), and the fill of filter popovers and the More filters drawer. Its rim is **Slate Card Rim** (`slate-card-rim`), the theme's `light` tone of the card colour.
- **Sunken Slate** (`sunken-slate`): cards nested inside cards (`bgt="dark"`), such as sub-panels, and the disc and W-Engine row cards.
- **Raised Slate** (`raised-slate`): tiles that sit on a card (`bgt="light"`), such as credit tiles, stat rows and editor groups. It is also the 1px divider under the command bar and under the filter drawer's header. **ZZZ Slate** (`zzz-slate`) is the nearly identical ZZZ-specific border and accent tone.
- **Text:** primary text at 90% white (`text-primary`), secondary text and counts at 70% white (`text-secondary`), muted footer and caption text (`text-muted`), and the active header tab (`text-bright`).

### Named Rules
**The Meaning-Only Rule.** Element, rank, Mindscape and roll colours appear only where that game fact is shown. A Fire-coloured button that has nothing to do with Fire is a bug.

**The Three Slates Rule.** Every container uses one of three steps: sunken (`sunken-slate`), card (`slate-card`) or raised (`raised-slate`). Don't invent a fourth navy.

White text on Teal Action and on Toggle Green measures about 3:1. That works for the bold button labels and counts these colours carry today, but it is not enough for long or small body text.

## Typography

**Body Font:** Inter (self-hosted through `@fontsource-variable/inter`, variable weights 100 to 900), with `sans-serif` fallback.

**Character:** a single neutral grotesque in many weights. Inter stays out of the way so numbers, game names and icons do the talking. Hierarchy comes from size and weight steps in MUI's default scale, not from a second typeface.

### Hierarchy
- **Headline** (400, 2.125rem, 1.235; MUI `h4`): page-level titles such as the app name on Home. At most one per page.
- **Title** (400, 1.5rem, 1.334; MUI `h5`): card headings like "Quick Links" and "Patch Notes", usually with a leading icon.
- **Subtitle** (500, 1.25rem, 1.6; MUI `h6`): panel and section headings such as the filter drawer's title and agent names on cards. The mobile app bar's wordmark uses it. The desktop wordmark is a lighter 1.125rem at weight 400, so it sits in the 44px bar.
- **Body** (400, 1rem, 1.5; MUI `body1`): default text, list items and descriptions.
- **Body Small** (400, 0.875rem, 1.43; MUI `body2`): dense stat rows, secondary descriptions, the command bar's count and the "Filtering" lead-in.
- **Label** (500, 0.875rem, 1.75; MUI `button`): button and toggle labels in sentence case. The theme turns off MUI's uppercase transform.
- **Label Small** (500, 0.8125rem, 1.75; MUI small `button`): everything in the command bar (filter pills, Add, Duplicates, sort) and the drawer's Reset.
- **Caption** (400, 0.75rem, 1.66): the footer disclaimer and version, plus input floating labels.

### Named Rules
**The Sentence Case Rule.** Labels are never uppercase. The theme sets `textTransform: 'none'` on buttons. Keep it that way, and don't fake caps with letter-spacing.

**The Numbers Are Bold Rule.** Counts and key values inside running text are set in bold (for example "Showing **0** out of 0 Items"), so the number is what the eye lands on. Numbers that change in place, such as the command bar's count and row-card stat values, use tabular figures (`font-variant-numeric: tabular-nums`) so they don't jitter.

## Layout

- **Shell:** a fixed column. At the top is a sticky 44px app bar, then on list pages and Optimize a sticky command bar directly beneath it, then a MUI `Container` as wide as the window (`maxWidth={false}`), a flexible spacer and a footer band. The container's side gutter is tight (4px below `sm`, 8px above it), so cards nearly reach the viewport edge. The header and command bar publish their heights as `--zo-header-h` and `--zo-commandbar-h`. Anything else that sticks or scrolls into view offsets from those, not from a hard-coded number. A warning strip sticks to the bottom of the window, above dialogs, only when a newer version of the app has saved in another tab.
- **Command bar:** each list page puts its common filters, count, sort and Add in one bar. It bleeds out to the container edge, wraps onto more lines when narrow, and adds a second line of active-filter chips only when a filter is on. Items run left to right: search or inline toggles, filter pills, More filters, a spacer, then the count, low-stakes text actions and Add at the right end.
- **Grid:** MUI `Grid` and `Stack`, plus CSS grid for inventories. Discs and W-Engines are a dense auto-fill grid of compact row cards (columns at least 300px wide, 8px gap). Characters is a card grid under its command bar. Home splits into a wide left column and a narrower right column. Optimize is a Setup tab and an Optimize & Builds tab, both kept mounted. Setup has a jump row to its sections, and the stats panel is pinned beside them.
- **Rhythm:** an 8px base unit (MUI `theme.spacing`). 4px gaps inside segmented groups, 8px between stacked controls, between command bar items and between cards, 16px card padding (8px below `sm` and on row cards), and 24px for list indents.
- **Breakpoints:** MUI defaults: `sm` 600px, `md` 900px, `lg` 1200px, `xl` 1536px. Below `md` the header becomes a fixed bar with a right-hand drawer. Header tab text labels appear from `lg`. Below that, tabs are icon plus count, with a tooltip.

### Named Rules
**The One Bar Rule.** A page gets one sticky command bar under the header. Its filters, count, sort and Add go in that bar, and the full filter panel goes in the More filters drawer. Don't stack filter cards above the content.

## Elevation & Depth

The system is flat. `MuiPaper` defaults to elevation 0, so cards and app bars cast no shadow. Depth comes from tonal steps: the page is the darkest navy, cards sit one step lighter, and tiles on cards one step lighter again. A thick rim of the card's own lighter tone marks each panel as an object. The sticky command bar also stays shadowless. It separates from scrolling content with near-opaque Footer Ink and a 1px Raised Slate divider. The only shadows are MUI's stock contained-button shadows and those on floating layers: menus, popovers, the filter and mobile drawers, modals, and the game tooltip's deep drop shadow (`0 12px 32px rgba(0,0,0,0.55)`).

### Named Rules
**The Rim, Not Shadow, Rule.** To set a panel apart, step its surface tone or give it the 4px rim. Don't add a box shadow to a resting card.

## Shapes

The shapes are soft and chunky. The theme's `shape.borderRadius` is 20px. MUI applies it to buttons, toggle groups, outlined inputs, cards and dialogs, so most short controls render as full pills.

- **Pill** (`pill`, 20px): every control and every top-level card. `borderRadius: 999` on the command bar's pills and count badges renders the same on controls this short.
- **Tile** (`tile`, 12px): tiles and cards nested inside a card, such as credit tiles, stat groups and image frames inside cards.
- **Inline** (`inline`, 4px): tiny inline badges (`SqBadge`) and thin bars.
- **Circle** (`circle`, 50%): agent and character portraits, disc and W-Engine art on row cards, Mindscape pips and round icon buttons.
- **Rim:** top-level `ZCard`s carry a 4px solid border in the card's lighter tone. Elements that highlight a selection use a 2 to 4px border in a game colour, such as the 3px rank ring around row-card art.

### Named Rules
**The Four Radii Rule.** Use pill, tile, inline or circle and nothing else. One-offs in the code today are drift: 10px on the game tooltip, 11px on image frames in disc and W-Engine cards, 16px, 30px, 40px, `1rem`, `1em`, and the numeric `sx` radii `0.5` (10px) and `5` (100px, on the Optimize progress bar). Bring them onto the scale when you touch them. Remember that a numeric `borderRadius` in `sx` is multiplied by 20px.

## Components

### Buttons
Chunky, filled and easy to hit.
- **Shape:** fully rounded pill (20px). The theme defaults every `Button` and `ButtonGroup` to `variant="contained"`.
- **Primary:** Cobalt fill with white label text in sentence case at weight 500, padded 6px 16px, usually with a leading icon. Hover darkens to Cobalt Deep. In the command bar the page's Add action is the small size (Label Small, padded 4px 10px) with a leading `+`.
- **Inspect / open:** Teal Action fill for Edit, Swap, equip and picker openers inside panels. Stretched full width where it opens a whole sub-panel, such as the Optimize disc filter.
- **Destructive / reset:** Alert Red fill, compact, with a leading icon.
- **Low-stakes text:** a Steel Grey text button for secondary bar actions (Duplicates, Clear all).
- **Grouped:** `ButtonGroup` joins related controls into one pill, such as the Sort field and its direction.

### Segmented toggles (signature)
`SolidToggleButtonGroup` and `SolidColoredToggleButton` (`libs/common/ui`) are the workbench's filter control. It is a pill split into equal segments, one per option: rarity S/A/B, sub count, slot 1 to 6, specialty, element and faction.
- **Unselected:** Steel Grey fill, darkening on hover over 0.25s.
- **Selected:** Toggle Green fill in filter panels and the More filters drawer. The Character page's inline specialty, element and rarity toggles select in Cobalt (`selectedColor="primary"`) instead, to match the Cobalt of the bar around them. Both darken on hover.
- **Tally:** each segment shows its label or game icon followed by a count chip, so the filter doubles as an inventory summary. The chip drops below `sm`. Element segments use the element's own icon colour on the neutral or selected fill.
- **Inline slot filter:** the Discs command bar uses a small plain MUI `ToggleButtonGroup` (outlined segments, no fill) for slots 1 to 6, so it stays light next to the pills.

### Conditional toggles
Buttons with a checkbox icon that switch a buff, filter or rule. Off is an outline in Steel Grey with no fill, and on is a Toggle Green fill, so a page of unused conditionals stays quiet. The Drive Disc main stats stay outlined when they are on, with a green outline and label: 22 of them can be on at once.

### Command bar (signature)
`CommandBar` (`libs/zzz/ui/src/Components/CommandBar.tsx`) is the sticky strip under the header on Discs, W-Engines, Characters and Optimize.
- **Surface** uses Footer Ink at 96% opacity, a 1px Raised Slate bottom border and 8px vertical padding. Keep the edges square and omit the card rim.
- **Filter pills:** `FilterPopoverButton` is a small outlined pill with a trailing chevron that opens a popover (Slate Card, 380px wide by default) holding one filter control. Idle, it is Steel Grey. With values selected it turns Cobalt, gets a 12% Cobalt wash, and shows a solid Cobalt count badge (18px tall, 11px bold).
- **More filters:** `FilterDrawerButton` is the same pill with a tune icon. It opens a 480px right-hand drawer in Slate Card holding the page's full filter panel. The drawer has a sticky header with a Subtitle title, a red Reset and a close button.
- **Active-filter chips:** a second line led by "Filtering" in Body Small secondary text, then one small removable chip per active filter in 45% Header Indigo, then a Clear all text button when more than one filter is on.
- **W-Engine exceptions:** keep the More filters label white with a secondary-text outline in both states for at least 4.5:1 contrast against the sticky bar. The badge and wash indicate active drawer filters. Show Clear all even for one filter. When there are no matches, put the single Clear all action beside the empty results message.
- **Count:** `CommandBarCount` shows the total, or "N of M" when filtered, in Body Small secondary text with tabular figures.
- **Search:** `CommandBarSearch` is a small outlined field 32px tall and 200px wide, with a leading search icon.
- **Optimize variant:** the bar holds the agent button (element-coloured, with the agent's portrait) and the target row. Its second line holds the Setup and Optimize & Builds tabs (32px tall) and, on Setup, a jump row of text buttons. A highlighted jump link (the section in view) is bold Cobalt on a 14% Cobalt wash.
  - The Optimize button ends the first line on both tabs and also runs on Ctrl+Enter (Cmd+Enter). It turns into a red Cancel during a search. The results tab shows the percentage, then a green tick if the search ended while Setup was open.
  - An edit that stops a search puts an amber notice under the bar, with the reason and, unless the chosen target can't be used, a Restart button.
  - Below `sm` the agent button is portrait-only, the metric and hit mode fold behind a tune button, and the Optimize button moves to the second line of the results tab. The stats sheet on Setup starts closed.

### Cards / Containers
- **ZCard** (`libs/zzz/ui`): Slate Card fill, a 4px Slate Card Rim border and a 20px radius. Pass `bgt="dark"` for a sunken card nested inside another card, or `bgt="light"` for a raised one.
- **CardThemed** (`libs/common/ui`): the same tones without the rim. Used for nested tiles, usually at a 12px radius.
- **Padding:** 16px `CardContent` (8px below `sm`). Headings carry a leading icon at the same optical size as the heading text.

### Row cards
`DiscRowCard` (176px tall) and `WengineRowCard` (148px tall) keep their equip, lock and edit actions. Preserve the 44px touch targets on coarse pointers when sizing the W-Engine row.
- **Inventory exception** — Use plain HTML and SVG with shared grid styles so scrolling can mount rows cheaply. Match the sunken `ZCard` (`bgt="dark"`) fill, rim and radius with 8px padding and a two-column grid.
- **Art** — Use a 56px circle for Drive Discs and an 80px circle for W-Engines. Both have a 3px ring in the rank colour. The level sits at the bottom in a small pill of 85% black, 12px bold.
- **Text:** the set or engine name in bold, small caption metadata in secondary text, and the main stat in the rank colour. Substats sit in two columns of Body Small with stat icons and tabular values.

### Game tooltip
`GameTooltip` (`libs/zzz/ui/src/GameTooltip`) shows the game's own text when you hover a Mindscape, skill, Core skill, W-Engine or Disc set.
- **Style:** pure black fill, white text, a 1px border of 12% white (also on the arrow), the deep floating shadow, 0.875rem text at 1.55 line height, and up to 400px wide. Long text scrolls inside it.
- **Behaviour:** it opens after a hover delay, closes on click until the pointer leaves, and greys out set bonuses that are not active at the shown piece count.

### Inputs / Fields
- **Style:** MUI outlined fields with a transparent fill, a thin light outline and a 20px radius, so text fields and autocompletes are pills too. The label floats into the outline.
- **Focus:** the outline turns Cobalt and the floating label turns Cobalt.
- **Dropdowns:** multi-select autocompletes (Disc Sets, Main Stats, Sub-Stats, Characters) use the same outlined pill and a trailing chevron. Selected values show as chips inside. In the command bar they live inside filter-pill popovers.

### Chips and badges
- **Tally:** a small rounded count chip sits after a header tab icon or a toggle segment label.
- **Count badge:** a solid Cobalt pill on an active filter pill showing how many values it has selected.
- **Active-filter chip:** a small removable chip in 45% Header Indigo under the command bar.
- **Database chip:** the active database name shows as a filled MUI `Chip` at the right end of the header.
- **SqBadge:** a compact 4px-radius badge with a palette fill for status words such as "COMPLETED". It is the one place uppercase appears, and only in inherited copy.

### Navigation
- **Desktop:** a sticky Night Bar app bar, 44px tall with no shadow, holding one row of MUI `Tabs`. The first tab is the wordmark "Zenless Optimizer". Then come icon tabs with counts for Discs, W-Engines, Characters and Optimize. Settings and the database chip are pushed to the far right.
- **Hover:** a 10% white wash over 0.5s.
- **Active:** a gradient from Header Indigo at the bottom up to Header Shade, bright text, and a hairline faux-bold text shadow. MUI's default 2px Cobalt indicator also underlines the active tab.
- **Mobile (below `md`):** a fixed Night Bar with the Subtitle wordmark and a menu button that opens a right-hand drawer in Header Shade. The drawer lists the same destinations with text labels. The active item takes the Header Indigo to Header Shade gradient running left to right, plus a 4px Cobalt indicator on its left edge.

### Footer
A thin Footer Ink band with caption text in `text-muted`. The left side holds the non-affiliation disclaimer and the right side the version link.

## Do's and Don'ts

### Do:
- **Do** build new surfaces from `ZCard` / `CardThemed` and theme palette keys (`contentNormal`, `contentDark`, `contentLight`, `info`, `success`, element keys), not raw hex in `sx`.
- **Do** keep the shell navy and spend saturated colour on game meaning or on the single primary action of a panel.
- **Do** use the four radii (20px pill, 12px tile, 4px inline, 50% circle) and the 8px spacing unit.
- **Do** give a list page one `CommandBar`. Put common filters inline as filter pills or segmented toggles with tallies, the full panel in the More filters drawer, and Add as a small Cobalt button at the right end.
- **Do** offset sticky and scrolled-to content from `--zo-header-h` and `--zo-commandbar-h` (`COMMAND_BAR_BOTTOM`), not a fixed pixel height.
- **Do** lead card headings with an icon and bold the key number in summary lines.
- **Do** keep button and tab labels in sentence case. The theme already turns off uppercase.

### Don't:
- **Don't** use an element, rank, Mindscape or roll colour for anything other than that game fact.
- **Don't** add box shadows to resting cards. Use a tonal step or the 4px rim instead.
- **Don't** stack filter cards or a full-width Add bar above an inventory. They belong in the command bar and its drawer.
- **Don't** introduce a new navy, radius or font. The Three Slates, Four Radii and single Inter family are the whole system.
- **Don't** add advertising, ad slots, or anything shaped like one.
- **Don't** set long or small body text on Teal Action or Toggle Green. White on those fills is only about 3:1.
