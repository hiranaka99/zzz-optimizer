// Per tab, and apart from this app's stored entries in localStorage. Other
// sites can share this origin's storage, hence the long name.
const attemptKey = 'zenlessOptimizerReloaded'

/** The browser may never carry out a reload, so don't wait for it forever. */
export const reloadTimeout = 10_000

/** The page on screen, once its own file has loaded and until it fails. */
let shownPage: string | undefined

/**
 * Forgets the last reload once the player leaves a page that didn't fail. Its
 * own file loading is too early: a part of it can still be missing, even one
 * that only loads on a click, and the tab would reload over and over.
 */
function leavePage() {
  if (shownPage === undefined) return
  shownPage = undefined
  try {
    sessionStorage.removeItem(attemptKey)
  } catch {
    // Without storage there is no attempt to forget either.
  }
}
if (typeof window !== 'undefined')
  window.addEventListener('pagehide', leavePage)

export function pageShown(page: string) {
  if (page !== shownPage) leavePage()
  shownPage = page
}

/**
 * Handles a page, or a part of it, that can't be loaded. Returns whether it
 * requested a reload. An open dialog only counts on the same page: React keeps
 * the previous page and its dialogs until the next page has loaded or failed.
 */
export function pageMissing(page: string, dialogOpen: boolean) {
  const samePage = page === shownPage
  if (!samePage) leavePage()
  shownPage = undefined
  return !(samePage && dialogOpen) && reloadOnce()
}

/**
 * Handles a file needed by the current page, such as a Web Worker, that can't
 * be loaded. Returns whether it requested a reload.
 */
export function assetMissing() {
  if (isDialogOpen() || (typeof navigator !== 'undefined' && !navigator.onLine))
    return false
  shownPage = undefined
  return reloadOnce()
}

/**
 * Whether a dialog is open that a reload would take from the player. One that
 * is still waiting for its content doesn't count: that may be what's missing.
 * Neither do drawers. They hold no unsaved input, and the phone's menu is still
 * closing when the page that was tapped in it fails.
 */
export function isDialogOpen() {
  if (typeof document === 'undefined') return false
  const dialogs = document.querySelectorAll(
    '[role="dialog"], [role="alertdialog"], dialog[open], .MuiModal-root:not(.MuiPopover-root)'
  )
  return [...dialogs].some(
    (dialog) =>
      !dialog.closest('.MuiDrawer-root') &&
      (!dialog.querySelector('[data-loading-dialog]') ||
        dialog.querySelector('input, textarea, select, [contenteditable]'))
  )
}

/**
 * Requests a reload, unless this tab has already tried one. Returns whether it
 * did. If the attempt can't be remembered, it doesn't reload.
 */
function reloadOnce() {
  if (
    typeof navigator === 'undefined' ||
    typeof location === 'undefined' ||
    !navigator.onLine
  )
    return false
  try {
    if (sessionStorage.getItem(attemptKey)) return false
    sessionStorage.setItem(attemptKey, 'true')
  } catch {
    return false
  }
  location.reload()
  return true
}
