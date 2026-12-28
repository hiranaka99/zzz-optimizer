# Live Import on a hosted site

Live Import is offered on every http or https site. ZZZ-Fetcher decides which sites may connect. It always allows [the hosted optimizer](https://hiranaka99.github.io/zzz-optimizer/), `http://localhost:4200` and `http://localhost:4300`. For any other site, start ZZZ-Fetcher with `--gui --allow-origin` and the site's exact address, such as `--gui --allow-origin https://optimizer.example`. This applies to one launch. Without it, ZZZ-Fetcher refuses the connection and Settings shows what to add.

Each site keeps its own browser storage, so databases and account links on a hosted site are separate from the local ones.

## Link once and mirror game gear

After logging in, check the verified game account and destination slot in **Settings → Live Import**. Choose **Back up, link and mirror** to match Drive Discs and W-Engines automatically. The optimizer saves the current database in this browser before it changes the slot. If the backup fails, the import stops.

Matching reserves unchanged copies first, then looks for compatible upgrades. Identical copies can be indistinguishable on the first import. The optimizer prefers the same wearer and keeps saved build references and local flags where possible. After linking, it tracks each game copy by its ID. The game can give the ID of dismantled gear to a new piece. The optimizer then removes the old piece, leaves its place in saved builds empty and adds the new one without the old flags. While Live Import is enabled and the linked slot is active, each update mirrors the gear in Fetcher's validated inventory. Extra gear disappears and affected builds keep empty positions. A change that Fetcher misses can take until the next complete login to appear.

To keep unmatched local gear, turn off **Mirror game gear** before choosing **Link and sync**. **Review inventory** still lets you choose individual matches manually.

## Make the swaps of a build

While Live Import manages the inventory, a build offers **Show swaps** instead of **Equip** or **Review**. The list names each piece to equip and who wears it now, and ticks off each swap that the game reports. It changes nothing itself and isn't saved: open it again to see what is left. If Live Import stops, or another tab is using it, the list says that its progress may be out of date.

## Account data and pull history

ZZZ-Fetcher also reports items, Bangboo, signal channels, the Inter-Knot level and, if turned on there, the pull history. The optimizer stores them in the linked slot for later features. The database card shows how many there are, and **Download** includes them. They arrive a few seconds after a change, also before the gear is complete. An older ZZZ-Fetcher doesn't offer them to Live Import, but its JSON file can have them.

Uploads and Live Import add new pulls to the stored ones, since HoYoverse only lists the last months. The other parts take the newest version. Data of a different game account replaces all of it. The upload preview warns about that.

## Restore the pre-sync backup

On the active database card, choose **Download pre-sync backup**. Use **Upload** on an empty slot to restore that file without changing the linked inventory. The file includes the original gear, flags and builds. It excludes the account link. Each slot keeps one pre-sync backup. Download it before clearing the slot, clearing site data or linking again with mirroring.

# Testing Live Import across tabs

Run `yarn nx e2e zzz-frontend` from the repository root. To run just [the Live Import test](../apps/zzz-frontend/e2e/live-import.spec.mts) against an existing production build with Chromium installed, use `yarn playwright test -c apps/zzz-frontend/e2e/playwright.config.mts live-import.spec.mts`.

The test opens the build on two loopback origins with separate browser storage. Playwright intercepts the WebSocket connections and sends [synthetic contract fixtures](../libs/zzz/db/src/lib/liveImport/examples/). You can leave ZZZ-Fetcher running.

The test checks shared account links, local flags and disabled controls across two tabs. It switches slots from standby, closes the active tab and delivers an update before the new snapshot. Downloads must still show the previous inventory. It also checks handover after a reload, independent approval on the second site, rejection of an invalid update and manual upload after turning off Live Import.

For the pending-dialog and backup races, run `node ../../node_modules/vitest/vitest.mjs run liveImport.spec.tsx databases.spec.ts optimizeEquip.spec.tsx` from `apps/zzz-frontend`. These checks include confirmations before the browser delivers a storage event and idle and page-exit backup writes.
