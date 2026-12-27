import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { log } from 'node:console';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { env } from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { chromium } from 'playwright';
import { installFixture } from './fixture.mjs';

const fps = 12;
const viewport = { width: 916, height: 660 };
const gif = 'ario-extension-demo.gif';
const still = 'ario-extension-preview.png';

async function openStage(page) {
  const site = 'https://atlas.example';
  const build = resolve('.output/chrome-mv3');
  const stage = join(import.meta.dirname, 'stage.html');
  const font = fileURLToPath(
    import.meta
      .resolve('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
  );

  // Serve both frames entirely from disk. No daemon, web server or real downloads.
  await page.route('**/*', (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== site) return route.abort();
    if (pathname === '/') return route.fulfill({ path: stage });
    if (pathname === '/inter.woff2') return route.fulfill({ path: font });
    if (!/^\/(popup\.html|(?:icon|chunks|assets)\/[\w.-]+)$/.test(pathname))
      return route.abort();
    return route.fulfill({ path: join(build, pathname) });
  });
  await page.addInitScript(installFixture);
  await page.clock.install();
  await page.goto(site);
  const popup = page.frame({ url: site + '/popup.html' });
  assert(popup, 'Could not load the built Chrome popup');
  // Pointer movement is frame-by-frame. Don't sample a native hover transition mid-fade.
  await popup.addStyleTag({ content: '* { transition: none !important; }' });
  await popup.getByText('Northern Lights.mp4', { exact: true }).waitFor();
  for (const frame of page.frames())
    await frame.evaluate(() => globalThis.document.fonts.ready);
  return popup;
}

async function record(page, dir) {
  const popup = await openStage(page);
  let frame = 0;
  let x = 553,
    y = 159;

  // A held frame only needs one screenshot.
  async function hold(count = 1) {
    const png = await page.screenshot();
    for (let i = 0; i < count; i++)
      await writeFile(join(dir, `${frame++}.png`), png);
    return png;
  }

  async function cursor(pulse = 0) {
    await page.mouse.move(x, y);
    await page.evaluate((args) => globalThis.drawCursor(args), [x, y, pulse]);
  }

  async function move(toX, toY, frames) {
    const fromX = x,
      fromY = y;
    for (let i = 1; i <= frames; i++) {
      const t = (1 - Math.cos((i / frames) * Math.PI)) / 2;
      x = Math.round(fromX + (toX - fromX) * t);
      y = Math.round(fromY + (toY - fromY) * t - 10 * Math.sin(t * Math.PI));
      await cursor();
      await hold();
    }
  }

  async function aim(locator, frames) {
    await locator.waitFor();
    const box = await locator.boundingBox();
    assert(box, 'Demo control is not visible: ' + locator);
    await move(
      Math.round(box.x + box.width * 0.63),
      Math.round(box.y + box.height * 0.57),
      frames,
    );
  }

  async function click(action = () => page.mouse.click(x, y)) {
    await cursor(1);
    await hold();
    await action();
    for (let pulse = 2; pulse <= 4; pulse++) {
      await cursor(pulse);
      await hold();
    }
    await cursor();
  }

  // Close the dashboard and trigger the sample page's download.
  await cursor();
  await hold(13);
  await move(53, 329, 12);
  await click();
  await hold(9);
  await aim(page.getByRole('button', { name: 'Download ZIP' }), 11);
  await hold(3);
  const start = popup.getByRole('button', { name: 'Start now' });
  await click(async () => {
    await page.mouse.click(x, y);
    await start.waitFor();
    await popup
      .locator('#confirmation-queue option[value="2"]')
      .waitFor({ state: 'attached' });
  });
  await hold(fps);
  const queue = popup.locator('#confirmation-queue');
  await aim(queue, 8);
  await click(async () => {
    // Native select menus are outside the screenshot surface.
    await queue.focus();
    await queue.press('ArrowDown');
    await queue.press('Enter');
    await queue.blur();
  });
  await hold(8);
  await aim(start, 8);
  await hold(3);

  // Freeze the transfer clock so screenshot speed doesn't determine which
  // frames contain the success notice. Let React flush asynchronous updates
  // between ticks, even on slower machines.
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1000);
  async function renderUntil(locator) {
    for (let tick = 0; tick < 25; tick++) {
      await page.clock.runFor(20);
      if (await locator.isVisible()) return;
    }
    assert.fail('Expected demo state: ' + locator);
  }
  const item = popup.getByRole('article', { name: 'Alpine-Atlas.zip' });
  await click(async () => {
    await page.mouse.click(x, y);
    await renderUntil(popup.getByText('Download added to Ario.'));
    await renderUntil(item.getByText('Creative assets', { exact: true }));
  });
  await hold(3);
  await move(574, 307, 8);

  // Let the popup's real polling loop render each second of the transfer.
  await page.clock.runFor(1000);
  for (let second = 1; second <= 6; second++) {
    await popup.evaluate((value) => globalThis.setProgress(value), second);
    await page.clock.runFor(1000);
    const percent = Math.floor((second * 100) / 6);
    await renderUntil(item.getByText(percent + '%', { exact: true }));
    const png = await hold(fps);
    if (percent === 50) await writeFile(join(dir, still), png);
  }
  await item.getByText('Completed', { exact: true }).waitFor();
  await hold(9);
  return frame;
}

function encode(dir, frames) {
  const filter =
    '[0:v]split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle';
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-framerate',
      String(fps),
      '-i',
      '%d.png',
      '-filter_complex',
      filter,
      '-loop',
      '0',
      gif,
    ],
    { cwd: dir, stdio: 'inherit' },
  );
  const info = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-count_frames',
      '-show_entries',
      'stream=codec_name,width,height,nb_read_frames',
      '-of',
      'json',
      gif,
    ],
    { cwd: dir, encoding: 'utf8' },
  );
  assert.deepEqual(JSON.parse(info).streams, [
    { codec_name: 'gif', ...viewport, nb_read_frames: String(frames) },
  ]);
}

const dir = await mkdtemp(join(tmpdir(), 'ario-demo-'));
try {
  const browser = await chromium.launch({
    channel: env.CHROME_PATH ? undefined : 'chrome',
    executablePath: env.CHROME_PATH,
    // Repaint complete tiles so icons don't depend on the previous frame.
    args: ['--disable-gpu', '--disable-partial-raster'],
  });
  let frames;
  try {
    const page = await browser.newPage({
      viewport,
      colorScheme: 'dark',
      locale: 'en-US',
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(5000);
    page.on('pageerror', (error) => log(error));
    frames = await record(page, dir);
    assert.deepEqual(await page.pageErrors(), []);
  } finally {
    await browser.close();
  }
  encode(dir, frames);
  await mkdir('docs/assets', { recursive: true });
  for (const name of [gif, still])
    await copyFile(join(dir, name), join('docs/assets', name));
  log(
    `Recorded ${frames} frames at ${fps} fps. Updated docs/assets/${gif} and docs/assets/${still}.`,
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}
