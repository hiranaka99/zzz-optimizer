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
  button-add:
    backgroundColor: "{colors.teal-action}"
    textColor: "#FFFFFF"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 16px"
  button-destructive:
    backgroundColor: "{colors.alert-red}"
    textColor: "#FFFFFF"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 16px"
  toggle-segment:
    backgroundColor: "{colors.steel-grey}"
    textColor: "#FFFFFF"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "7px"
  toggle-segment-selected:
    backgroundColor: "{colors.toggle-green}"
    textColor: "#FFFFFF"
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
    padding: "8px"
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

The controls are chunky and tactile. Buttons are filled pills, filters are segmented pill rows you can hit without aiming, and cards sit in a thick lighter rim so each panel reads as one object. Density comes from tight 8px rhythm and full-width controls, not from shrinking things. Players read this at a desktop between sessions, often with a screenshot of their in-game inventory next to it. Every panel should say what it holds and what you can do with it at a glance.

This is a Material UI dark theme (`libs/common/ui/src/theme`, extended by `libs/zzz/theme/src/Theme.tsx`). It has its own tonal surfaces, a 20px shape radius and Inter type. Future work extends that theme. It does not replace it with ad-hoc styles.

**Key Characteristics:**
- Quiet shell, loud data: navy neutrals for chrome, saturated game colours only where they carry game meaning or mark the primary action.
- Flat tonal layering. Depth comes from lighter surfaces and thick rims, not shadows.
- Fully rounded, filled, full-width controls that are big enough to hit without aiming.
- Inter throughout, sentence case, no uppercase button labels.
- Counts and tallies are everywhere (header tabs, filter segments), so the inventory is always visible.

## Colors

A deep ink-navy shell in three tonal steps, one cobalt for primary actions, and a full set of game-semantic colours used only for game meaning.

### Primary
- **Cobalt** (`cobalt`): the default filled button, sort and dropdown controls, links, focused input outlines, and slider tracks. Its hover state is **Cobalt Deep** (`cobalt-deep`).
- **Header Indigo** (`header-indigo`): appears only as the bottom of the active header tab's gradient, which fades up into **Header Shade** (`header-shade`). It is the one gradient in the chrome.

### Secondary
- **Teal Action** (`teal-action`, MUI `info`): the "add something to the bench" colour. Used on full-width Add Disc, Add Character and Add W-Engine bars, Show Duplicates, and similar create or inspect actions.
- **Toggle Green** (`toggle-green`, MUI `success`): the selected state of segmented filter toggles, plus "done" badges. Its hover state is **Toggle Green Deep**.
- **Steel Grey** (`steel-grey`, MUI `secondary`): the unselected state of segmented toggles. Its hover state is **Steel Grey Deep**.

### Tertiary
- **Alert Red** (`alert-red`): destructive and reset actions only, such as Reset filters and delete.
- **Amber Warning** (`amber-warning`): warnings.

### Game-semantic colours
These come from the game and mean exactly one thing each. Use them for icons, chips, text tints and small accents attached to that meaning. Never use them for chrome.
- **Elements:** Fire (`element-fire`), Ice (`element-ice`), Electric (`element-electric`), Frost (`element-frost`), Physical (`element-physical`), Ether (`element-ether`), Wind (`element-wind`), Lumiflux (`element-lumiflux`). Several also define a hotter `light` variant in the theme for emphasis.
- **Ranks:** S (`rank-s`), A (`rank-a`), B (`rank-b`). Disc and W-Engine art backgrounds use rarity gradients (`.grad-S`, `.grad-A`, `.grad-B` in `apps/zzz-frontend/src/styles.scss`), which run from a muted dark corner to the rank's warm, violet or teal colour.
- **Mindscapes:** active (`mindscape-on`) and inactive (`mindscape-off`).
- **Substat roll quality:** `roll1` to `roll6` in the common theme, running from grey through green and teal to violet.

### Neutral
- **Deep Ink Navy** (`deep-ink-navy`): page background and MUI `paper`.
- **Night Bar** (`night-bar`): the app bar, the darkest surface. It anchors the top edge.
- **Footer Ink** (`footer-ink`): footer band.
- **Slate Card** (`slate-card`): the default card (`ZCard`, `CardThemed`). Its rim is **Slate Card Rim** (`slate-card-rim`), the theme's `light` tone of the card colour.
- **Sunken Slate** (`sunken-slate`): cards nested inside cards (`bgt="dark"`), such as roadmap milestones and sub-panels.
- **Raised Slate** (`raised-slate`): tiles that sit on a card (`bgt="light"`), such as credit tiles, stat rows and editor groups. **ZZZ Slate** (`zzz-slate`) is the nearly identical ZZZ-specific border and accent tone.
- **Text:** primary text at 90% white (`text-primary`), secondary text at 70% white (`text-secondary`), muted footer and caption text (`text-muted`), and the active header tab (`text-bright`).

### Named Rules
**The Meaning-Only Rule.** Element, rank, Mindscape and roll colours appear only where that game fact is shown. A Fire-coloured button that has nothing to do with Fire is a bug.

**The Three Slates Rule.** Every container uses one of three steps: sunken (`sunken-slate`), card (`slate-card`) or raised (`raised-slate`). Don't invent a fourth navy.

White text on Teal Action and on Toggle Green measures about 3:1. That works for the bold button labels and counts these colours carry today, but it is not enough for long or small body text.

## Typography

**Body Font:** Inter (self-hosted through `@fontsource/inter`, weights 300 to 900), with `sans-serif` fallback.

**Character:** a single neutral grotesque in many weights. Inter stays out of the way so numbers, game names and icons do the talking. Hierarchy comes from size and weight steps in MUI's default scale, not from a second typeface.

### Hierarchy
- **Headline** (400, 2.125rem, 1.235; MUI `h4`): page-level titles such as the app name on Home. At most one per page.
- **Title** (400, 1.5rem, 1.334; MUI `h5`): card headings like "Quick Links" and "Roadmap", usually with a leading icon.
- **Subtitle** (500, 1.25rem, 1.6; MUI `h6`): panel and section headings such as "Disc Filter" and agent names on cards. The header wordmark uses this size at weight 400.
- **Body** (400, 1rem, 1.5; MUI `body1`): default text, list items and descriptions.
- **Body Small** (400, 0.875rem, 1.43; MUI `body2`): dense stat rows and secondary descriptions.
- **Label** (500, 0.875rem, 1.75; MUI `button`): button and toggle labels in sentence case. The theme turns off MUI's uppercase transform.
- **Caption** (400, 0.75rem, 1.66): the footer disclaimer and version, plus input floating labels.

### Named Rules
**The Sentence Case Rule.** Labels are never uppercase. The theme sets `textTransform: 'none'` on buttons. Keep it that way, and don't fake caps with letter-spacing.

**The Numbers Are Bold Rule.** Counts and key values inside running text are set in bold (for example "Showing **0** out of 0 Items"), so the number is what the eye lands on.

## Layout

- **Shell:** a fixed column. The app bar is at the top, then a centred MUI `Container` at `maxWidth="xl"` (1536px), then a flexible spacer and a footer band. The container's side gutter is tight (4px below `sm`, 8px above it), so cards nearly reach the viewport edge.
- **Grid:** MUI `Grid` and `Stack`. Pages are panels of cards. Home splits into a wide left column and a narrower right column. Discs uses a two-column filter card over an inventory grid. Characters is a filter card over a card grid.
- **Rhythm:** an 8px base unit (MUI `theme.spacing`). 4px gaps inside segmented groups, 8px between stacked controls and between cards, 16px card padding (8px below `sm`), and 24px for list indents.
- **Full-width actions:** the main action on a page (Add Disc, Add Character) is a full-width teal bar directly under the filters. Secondary actions sit beside it in a narrower bar.
- **Breakpoints:** MUI defaults: `sm` 600px, `md` 900px, `lg` 1200px, `xl` 1536px. Below `md` the header becomes a fixed bar with a right-hand drawer. Header tab text labels appear only at `xl`. Below that, tabs are icon plus count, with a tooltip.

## Elevation & Depth

The system is flat. `MuiPaper` defaults to elevation 0, so cards and app bars cast no shadow. Depth comes from tonal steps: the page is the darkest navy, cards sit one step lighter, and tiles on cards one step lighter again. A thick rim of the card's own lighter tone marks each panel as an object. The only shadows are MUI's stock contained-button shadows and the shadows on floating layers: menus, popovers, the mobile drawer and modals.

### Named Rules
**The Rim, Not Shadow, Rule.** To set a panel apart, step its surface tone or give it the 4px rim. Don't add a box shadow to a resting card.

## Shapes

The shapes are soft and chunky. The theme's `shape.borderRadius` is 20px. MUI applies it to buttons, toggle groups, outlined inputs, cards and dialogs, so most short controls render as full pills.

- **Pill** (`pill`, 20px): every control and every top-level card.
- **Tile** (`tile`, 12px): tiles and cards nested inside a card, such as credit tiles, stat groups and image frames inside cards.
- **Inline** (`inline`, 4px): tiny inline badges (`SqBadge`) and thin bars.
- **Circle** (`circle`, 50%): agent and character portraits, Mindscape pips and round icon buttons.
- **Rim:** top-level `ZCard`s carry a 4px solid border in the card's lighter tone. Elements that highlight a selection use a 2 to 4px border in a game colour.

### Named Rules
**The Four Radii Rule.** Use pill, tile, inline or circle and nothing else. One-offs in the code today (16px, 30px, 40px, `1em`, and `borderRadius: 0.5`, which MUI scales to 10px) are drift. Bring them onto the scale when you touch them. Remember that a numeric `borderRadius` in `sx` is multiplied by 20px.

## Components

### Buttons
Chunky, filled and easy to hit.
- **Shape:** fully rounded pill (20px). The theme defaults every `Button` and `ButtonGroup` to `variant="contained"`.
- **Primary:** Cobalt fill with white label text in sentence case at weight 500, padded 6px 16px, usually with a leading icon. Hover darkens to Cobalt Deep.
- **Add / create:** Teal Action fill, often stretched full width, with a leading `+` or document icon.
- **Destructive / reset:** Alert Red fill, compact, with a leading icon.
- **Grouped:** `ButtonGroup` joins related controls into one pill, such as the Sort field and its direction.

### Segmented toggles (signature)
`SolidToggleButtonGroup` (`libs/common/ui`) is the workbench's main filter control. It is a full-width pill split into equal segments, one per option: rarity S/A/B, sub count, slot 1 to 6, specialty, element and faction.
- **Unselected:** Steel Grey fill, darkening on hover over 0.25s.
- **Selected:** Toggle Green fill, darkening on hover.
- **Tally:** each segment shows its label or game icon followed by a count chip, so the filter doubles as an inventory summary. Element segments use the element's own icon colour on the neutral or green fill.

### Cards / Containers
- **ZCard** (`libs/zzz/ui`): Slate Card fill, a 4px Slate Card Rim border and a 20px radius. Pass `bgt="dark"` for a sunken card nested inside another card, or `bgt="light"` for a raised one.
- **CardThemed** (`libs/common/ui`): the same tones without the rim. Used for nested tiles, usually at a 12px radius.
- **Padding:** 16px `CardContent` (8px below `sm`). Headings carry a leading icon at the same optical size as the heading text.

### Inputs / Fields
- **Style:** MUI outlined fields with a transparent fill, a thin light outline and a 20px radius, so text fields and autocompletes are pills too. The label floats into the outline.
- **Focus:** the outline turns Cobalt and the floating label turns Cobalt.
- **Dropdowns:** multi-select autocompletes (Disc Sets, Main Stats, Sub-Stats, Characters) use the same outlined pill and a trailing chevron. Selected values show as chips inside.

### Chips and badges
- **Tally:** a small rounded count chip sits after a header tab icon or a toggle segment label.
- **Database chip:** the active database name shows as a filled MUI `Chip` at the right end of the header.
- **SqBadge:** a compact 4px-radius badge with a palette fill for status words such as "COMPLETED". It is the one place uppercase appears, and only in inherited copy.

### Navigation
- **Desktop:** a Night Bar app bar with no shadow, holding one row of MUI `Tabs`. The first tab is the wordmark "Zenless Optimizer". Then come icon tabs with counts for Discs, W-Engines, Characters and Optimize. Settings and the database chip are pushed to the far right.
- **Hover:** a 10% white wash over 0.5s.
- **Active:** a vertical gradient from Header Indigo up to Header Shade, bright text, and a hairline faux-bold text shadow. There is no underline indicator.
- **Mobile (below `md`):** a fixed Night Bar with a menu button that opens a right-hand drawer listing the same destinations.

### Footer
A thin Footer Ink band with caption text in `text-muted`. The left side holds the non-affiliation disclaimer and the right side the version link.

## Do's and Don'ts

### Do:
- **Do** build new surfaces from `ZCard` / `CardThemed` and theme palette keys (`contentNormal`, `contentDark`, `contentLight`, `info`, `success`, element keys), not raw hex in `sx`.
- **Do** keep the shell navy and spend saturated colour on game meaning or on the single primary action of a panel.
- **Do** use the four radii (20px pill, 12px tile, 4px inline, 50% circle) and the 8px spacing unit.
- **Do** make filters segmented toggles with tallies, and make the page's main create action a full-width teal bar.
- **Do** lead card headings with an icon and bold the key number in summary lines.
- **Do** keep button and tab labels in sentence case. The theme already turns off uppercase.

### Don't:
- **Don't** use an element, rank, Mindscape or roll colour for anything other than that game fact.
- **Don't** add box shadows to resting cards. Use a tonal step or the 4px rim instead.
- **Don't** introduce a new navy, radius or font. The Three Slates, Four Radii and single Inter family are the whole system.
- **Don't** add advertising, ad slots, or anything shaped like one.
- **Don't** set long or small body text on Teal Action or Toggle Green. White on those fills is only about 3:1.
