# Live Import on a hosted site

Live Import is offered on every http or https site. ZZZ-Fetcher decides which sites may connect: `http://localhost:4200` and `http://localhost:4300` always, and any other site once its exact address is added under **More settings → Extra Zenless Optimizer sites** in ZZZ-Fetcher. That setting is saved for future launches; `--allow-origin` adds a site for one launch. Until the site is added, ZZZ-Fetcher refuses the connection and Settings shows the address to add.

Each site keeps its own browser storage, so databases and account links on a hosted site are separate from the local ones.

# Testing Live Import across tabs

Run these commands from the repository root with the workspace dependencies installed. Leave ports 4200, 4300 and 23314 free. The test serves a production build on both supported origins and starts a controlled loopback WebSocket server in place of ZZZ-Fetcher. It uses a fresh browser context and the [synthetic contract fixtures](../libs/zzz/db/src/lib/liveImport/examples/).

```powershell
Push-Location apps/zzz-frontend
node ../../node_modules/vite/bin/vite.js build
Pop-Location
npm install --prefix tmp/live-import --no-audit --no-fund playwright-core@1.66.0 ws@8.23.1
node_modules/.bin/esbuild.cmd tools/scripts/live-import.mjs --tsconfig=tsconfig.base.json --bundle --platform=node --external:playwright-core --external:ws --external:vite --outfile=tmp/live-import/check.cjs
$env:BROWSER_CHANNEL = 'msedge'
node tmp/live-import/check.cjs
```

For Playwright Chromium, leave `BROWSER_CHANNEL` unset and run `node tmp/live-import/node_modules/playwright-core/cli.js install chromium` before the last command.

The test checks simultaneous connections, navigation, shared account links, local flags and disabled controls, then switches slots from standby. It closes the active tab and delivers an early change before the new snapshot. Downloads must show the previous inventory until the snapshot arrives. It then checks a reload, independent approval on the other site, handover when disabled and a manual JSON upload.

For the pending-dialog and backup races, run `node ../../node_modules/vitest/vitest.mjs run liveImport.spec.tsx databases.spec.ts optimizeEquip.spec.tsx` from `apps/zzz-frontend`. These checks include confirmations before the browser delivers a storage event and idle and page-exit backup writes.
