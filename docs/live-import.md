# Live Import on a hosted site

Live Import is offered on every http or https site. ZZZ-Fetcher decides which sites may connect: `http://localhost:4200` and `http://localhost:4300` always, and any other site once its exact address is added under **More settings → Extra Zenless Optimizer sites** in ZZZ-Fetcher. That setting is saved for future launches; `--allow-origin` adds a site for one launch. Until the site is added, ZZZ-Fetcher refuses the connection and Settings shows the address to add.

Each site keeps its own browser storage, so databases and account links on a hosted site are separate from the local ones.

## Link once and mirror game gear

After logging in, check the verified game account and destination slot in **Settings → Live Import**. Choose **Back up, link and mirror** to match Drive Discs and W-Engines automatically. The optimizer saves the current database in this browser before it changes the slot. If the backup fails, the import stops.

Matching reserves unchanged copies first, then looks for compatible upgrades. Identical copies can be indistinguishable on the first import. The optimizer prefers the same wearer and keeps saved build references and local flags where possible. After linking, it tracks each game copy by its ID. The game can give the ID of dismantled gear to a new piece. The optimizer then removes the old piece, leaves its place in saved builds empty and adds the new one without the old flags. While Live Import is enabled and the linked slot is active, each update mirrors the gear in Fetcher's validated inventory. Extra gear disappears and affected builds keep empty positions. A change that Fetcher misses can take until the next complete login to appear.

To keep unmatched local gear, turn off **Mirror game gear** before choosing **Link and sync**. **Review inventory** still lets you choose individual matches manually.

## Make the swaps of a build

While Live Import manages the inventory, a build offers **Show swaps** instead of **Equip** or **Review**. The list names each piece to equip and who wears it now, and ticks off each swap that the game reports. It changes nothing itself and isn't saved: open it again to see what is left. If Live Import stops, or another tab is using it, the list says that its progress may be out of date.

## Restore the pre-sync backup

On the active database card, choose **Download pre-sync backup**. Use **Upload** on an empty slot to restore that file without changing the linked inventory. The file includes the original gear, flags and builds. It excludes the account link. Each slot keeps one pre-sync backup. Download it before clearing the slot, clearing site data or linking again with mirroring.

# Testing Live Import across tabs

Run these commands from the repository root with the workspace dependencies installed. Leave ports 4200 and 4300 free. The test serves a production build on both supported origins and redirects the test browser's ZZZ-Fetcher connection to a controlled loopback WebSocket server on a free port. It uses a fresh browser context and the [synthetic contract fixtures](../libs/zzz/db/src/lib/liveImport/examples/).

```powershell
Push-Location apps/zzz-frontend
node ../../node_modules/vite/bin/vite.js build
Pop-Location
npm install --prefix tmp/live-import --no-audit --no-fund ws@8.23.1
node_modules/.bin/esbuild.cmd tools/scripts/live-import.mjs --tsconfig=tsconfig.base.json --bundle --platform=node --external:playwright-core --external:ws --external:vite --outfile=tmp/live-import/check.cjs
$env:BROWSER_CHANNEL = 'msedge'
node tmp/live-import/check.cjs
```

For Playwright Chromium, leave `BROWSER_CHANNEL` unset and run `node node_modules/playwright-core/cli.js install chromium` before the last command.

The test checks simultaneous connections, navigation, shared account links, local flags and disabled controls, then switches slots from standby. It closes the active tab and delivers an early change before the new snapshot. Downloads must show the previous inventory until the snapshot arrives. It then checks a reload, independent approval on the other site, handover when disabled, rejection of an invalid delta without inventory changes and a manual JSON upload.

For the pending-dialog and backup races, run `node ../../node_modules/vitest/vitest.mjs run liveImport.spec.tsx databases.spec.ts optimizeEquip.spec.tsx` from `apps/zzz-frontend`. These checks include confirmations before the browser delivers a storage event and idle and page-exit backup writes.
