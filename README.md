# Ario for Chrome and Firefox

**Queue downloads from your toolbar.** [Ario](https://github.com/peymanAzad/ario) keeps them running on your computer after you close the browser.

[Quick start](#quick-start) · [Install the extension](#load-a-release-package-locally) · [Build from source](#rebuild-from-source) · [Privacy](docs/release/PRIVACY.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/ario-extension-preview.png">
  <img src="docs/assets/ario-extension-demo.gif" alt="Ario captures Alpine-Atlas.zip from a web page. The user selects Creative assets, clicks Start now, and watches the download reach 100% in the toolbar.">
</picture>

_The demo uses sample downloads. For the same colors, choose **Settings → Appearance → Dark**._

## Quick start

1. **Start Ario on this computer.** [Install Ario and aria2](https://github.com/peymanAzad/ario#-installation). Open `ario` to start the daemon, or run `ario_daemon` with `aria2c` on your `PATH`. You can also [start Ario at sign-in](https://github.com/peymanAzad/ario#browser-extension-and-desktop-sign-in).
2. **Connect the extension.** [Load the Chrome or Firefox package](#load-a-release-package-locally) and pin Ario to your toolbar. Select **Open settings → Test connection**. Look for **Connected · aria2 is ready**.
3. **Try a download.** Click a download link. When the Ario popup opens, pick a queue and select **Start now**. You can also right-click a supported link and choose **Download with Ario**.

The default address is `http://127.0.0.1:47812`. If you changed the port, enter the matching HTTP address in Settings and select **Save address**. The extension supports only `127.0.0.1`, `localhost`, and `[::1]`.

## From the toolbar

- **Save a batch of links.** Open **Add download** and paste text containing HTTP(S) or magnet links. Select the ones you want, or switch to **Torrent file** to load a local `.torrent`.
- **Run large downloads overnight.** Open **Manage queues**, create or edit a queue, and choose **Schedule**. Set a one-time, daily, or weekly download window.
- **Find media on the current tab.** Play a direct video or audio file, then open **Media** or select **Download with Ario** beside a supported player. The file URL must work on its own.
- **Open a finished file.** Click a completed download to open it in your default app. **Open containing folder** selects the file when your desktop file manager supports it.

## Choose what Ario captures

Browser capture and media detection are on by default. Ario asks before taking over eligible downloads. If the popup doesn't open, click the badge on the Ario toolbar icon to review the request.

| What you want                                   | What to choose                                                        |
| ----------------------------------------------- | --------------------------------------------------------------------- |
| Leave this download in the browser              | **Keep in browser** in the confirmation                               |
| Use your saved queue and settings automatically | **Don’t show me again** in the confirmation                           |
| Keep future downloads in the browser            | Turn off **Settings → Browser downloads → Capture browser downloads** |
| Stop detecting audio and video                  | Turn off **Settings → Media → Detect media**                          |

After an automatic capture, Ario opens Downloads when the browser allows it. Updates preserve your preferences, though your browser may ask you to approve new permissions.

Session sharing is off by default. Read the [privacy notice](docs/release/PRIVACY.md) and [capture limitations](docs/release/STORE.md#capture-limitations) for details on cookies, permissions, and downloads that stay in the browser.

## Load a release package locally

If you don't have the ZIPs, [build them from source](#rebuild-from-source).

- **Chrome** — Extract `ario-extension-0.1.0-chrome.zip`. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the extracted directory containing `manifest.json`.
- **Firefox** — Open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and choose `ario-extension-0.1.0-firefox.zip`. The temporary installation lasts until Firefox exits. Regular distribution requires Mozilla signing.

## Daemon compatibility

Management was verified with Ario 0.2.4 at `da9ef00`. Link handoff and automatic capture require browser handoff API v1, available at `640cc1c` or a later compatible revision. Both revisions report 0.2.4. Check **Settings → Browser downloads** for upgrade guidance.

Opening files and folders requires a daemon running in your desktop session. Its `GET /health` response must report `open_download_file` and `open_download_folder` for the respective actions.

## Rebuild from source

Release build environment was Fedora Linux x86-64, Node.js **24.22.3**, and pnpm **10.30.0**. Install [Node.js 24.22.3](https://nodejs.org/en/blog/release/v24.22.3/) and [pnpm 10.30.0](https://pnpm.io/installation). The commands run from the repository or the extracted Firefox source ZIP:

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm zip
```

Use `pnpm zip:firefox` for Firefox only. WXT, Vite, and all package versions resolve through the included lockfile. The first install needs access to the public package registry. Building requires no daemon, browser, credentials, signing keys, or external build service.

The outputs under `.output/` are `ario-extension-0.1.0-chrome.zip`, `ario-extension-0.1.0-firefox.zip`, and `ario-extension-0.1.0-firefox-sources.zip`. The unpacked extension files are under `.output/chrome-mv3/` and `.output/firefox-mv3/`. To compare two builds, compare the files inside the ZIPs independently of archive metadata.

See [Privacy](docs/release/PRIVACY.md) and [Verification and store materials](docs/release/STORE.md).

## Regenerate the demo

Run `pnpm demo` from the repository root to rebuild the Chrome popup and record the GIF and reduced-motion preview. See the [recording guide](docs/demo.md) for prerequisites and how to change the walkthrough.
