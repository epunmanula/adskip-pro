<p align="center"><img src="public/icons/128.png" width="64" alt=""></p>

# AdSkip Pro

When YouTube offers **Skip Ad**, AdSkip Pro clicks it for you. Open the toolbar popup to pause automation, adjust ad audio, or see how many ads you skipped today.

**Desktop YouTube · Chrome, Edge & Brave · Manifest V3**  
Built by **Epun Manula** at **EmmE Labs**.

## Inside the popup

<img src="docs/popup.png" width="320" alt="AdSkip Pro dark dashboard with skip totals, estimated time saved and three player controls">

| Control | What it does | Default |
| --- | --- | --- |
| Auto Skip | Clicks a visible, enabled native skip button during an ad. | On |
| Auto Mute | Silences ad audio and restores the previous mute state. | Off |
| Close Overlay | Dismisses recognized ad overlays with native close buttons. | On |

**History** shows daily and weekly totals. **Settings** includes Light, Dark and System themes, local debug logging and a statistics reset.

## Get the build

Open the [GitHub Actions build](../../actions/workflows/build.yml), choose a successful run and download the **AdSkip-Pro** artifact while signed in. Extract it to find the versioned extension ZIP. You can also build the same ZIP from source below.

## Install

1. Extract AdSkip-Pro-1.0.0.zip into a permanent folder, or use the generated dist folder directly.
2. Visit chrome://extensions in Chrome, edge://extensions in Edge, or brave://extensions in Brave.
3. Enable Developer mode, choose **Load unpacked**, and select the folder containing manifest.json.
4. Reload existing YouTube tabs. Open AdSkip Pro from the extensions menu. Auto Skip and Close Overlay start enabled. Auto Mute starts disabled.

To update, replace the extracted files, click Reload on the extension card, and reload open YouTube tabs.

## Controls and counting

The master switch pauses all player actions. Auto Mute remembers whether the ad's video element was already muted, leaves volume levels alone, and releases its mute when the ad ends or the feature is switched off. A manual unmute gives the viewer control for the rest of that ad. Close Overlay targets the close button inside recognized ad overlays.

The player observer coalesces relevant changes into a 16 ms scan. It checks native control selectors, ancestor visibility and disabled states. A separate observer tracks player replacement. Each tab keeps its own click state. The service worker serializes writes to local storage across tabs.

A click increments history only when the player leaves ad mode or changes media source within 1.6 seconds. This is an observable confirmation heuristic. Slow transitions can be missed, and a natural ad ending immediately after a click can count. Unknown player layouts may leave controls for manual use. The time-saved estimate assumes five seconds per counted skip. Daily counts use the device's local date. Weekly totals group days beginning Monday.

## Development

Use Node.js 24 and npm. From this directory run:

    npm ci
    npm test
    npm run package

Packaging type-checks TypeScript, bundles the React popup with Vite and Tailwind, builds the isolated content script and worker, then verifies the ZIP against dist. npm run dev starts the popup asset server. Exercise extension APIs through the unpacked production build.

The production build passed 17 unit tests and a Chromium smoke test using two fixture tabs. To repeat the browser test:

    npx playwright install chromium
    npm run smoke

Set CHROMIUM_PATH to a compatible Chromium for Testing executable to reuse a local installation. The smoke suite loads dist into a temporary headless Chromium profile and serves controlled player fixtures at matched URLs. It exercises two tabs, settings, keyboard input, counter updates, audio and responsive popup sizing. For a live release check, play a skippable ad, a non-skippable ad and consecutive ads on desktop YouTube, including fullscreen and theater mode. Confirm normal playback audio and the popup counter after each transition.

## Source

- src/player.ts contains control selectors, audio ownership and player lifecycle.
- src/content.ts connects storage preferences to each tab.
- src/worker.ts and src/store.ts validate messages and persist local settings and date totals.
- src/popup.tsx and src/style.css implement the dashboard.
- tests/extension.test.ts contains mock DOM and storage tests.
- scripts contains browser verification and packaging. GitHub Actions runs both on pushes and pull requests.

See [the privacy policy](PRIVACY.md) for data handling.

