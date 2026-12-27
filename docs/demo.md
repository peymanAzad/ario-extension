# Record the README demo

The recorder builds the Chrome extension and displays its production popup in a sample page. Playwright drives the popup in a temporary headless browser profile. The page, fonts and extension files load from disk. Sample messages simulate browser capture, queues and transfer progress. No running daemon, browser account or real downloads are needed.

## Run it

Use a repository checkout with the [project's Node.js and pnpm versions](../README.md#rebuild-from-source). Install Google Chrome and put `ffmpeg` and `ffprobe` on your `PATH`. FFmpeg needs the `palettegen` and `paletteuse` filters.

From the repository root, install the locked dependencies once and record the demo.

```sh
pnpm install --frozen-lockfile
pnpm demo
```

For a custom Chrome or Chromium installation, set `CHROME_PATH` to the browser executable.

```sh
CHROME_PATH=/path/to/chromium pnpm demo
```

The command replaces [the looping GIF](assets/ario-extension-demo.gif) and [the reduced-motion still](assets/ario-extension-preview.png) after verifying the transfer completes and FFprobe can read every frame. Temporary frames are removed on exit. The current take is 916 × 660 at 12 FPS, with the still captured at 50% progress. Different browser and FFmpeg versions can produce slightly different pixels or file sizes.

## Change the walkthrough

- [record.mjs](../scripts/demo/record.mjs) controls the pointer, clicks, pauses and encoding. `hold(12)` displays one screenshot for one second at 12 FPS. The Playwright clock advances the popup's polling timers independently of capture speed.
- [fixture.mjs](../scripts/demo/fixture.mjs) supplies the sample files, queue names and browser API responses. Keep the filename, queue and progress checks in the recorder in sync with any changes here.
- [stage.html](../scripts/demo/stage.html) draws the sample site, browser frame, cursor and click indicator. The popup comes from `.output/chrome-mv3/`.

Before committing, review both assets. Check that the selected queue appears on the ZIP download, the progress reaches 100%, and the [README](../README.md) alt text still describes the sequence.
