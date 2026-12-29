import { readFile } from 'node:fs/promises';
import { env } from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { chromium } from 'playwright';

// Run with Node and Playwright Chromium, or set CHROME_PATH to a local Chrome.
// Extension builds use the generated PNGs and do not require a browser.
const css = await readFile(new URL('icon.css', import.meta.url), 'utf8');
const frames = [
  { name: 'idle', glow: 0, pulse: 0 },
  { name: 'glow-low', glow: 95, pulse: 0 },
  { name: 'glow-mid', glow: 185, pulse: 0 },
  { name: 'active', glow: 280, pulse: 0 },
  { name: 'received-rise', glow: 160, pulse: 72 },
  { name: 'received-peak', glow: 280, pulse: 166 },
  { name: 'received-fall', glow: 200, pulse: 322 },
];
const markup = `
    <style>${css}</style>
    <svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="glow">
          <stop offset="15%" />
          <stop offset="100%" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect class="tile" x="0.1" y="0.1" width="15.8" height="15.8" rx="4.4" />
      <ellipse class="halo" cx="8" cy="7" rx="7.3" ry="6.4" fill="url(#glow)" />
      <path class="arrow" d="M8 3.5v6.25m-3.25-3.25L8 9.75l3.25-3.25" />
      <path class="tray" d="M4.25 12.5h7.5" />
    </svg>
  `;
const browser = await chromium.launch({ executablePath: env.CHROME_PATH });
try {
  for (const size of [16, 32, 48, 96, 128]) {
    // Keep each transparent canvas at a fixed size to avoid stale pixels on resize.
    const page = await browser.newPage({
      viewport: { width: size, height: size },
    });
    await page.setContent(markup);
    for (const { name, glow, pulse } of frames) {
      if (size > 32 && name !== 'idle') continue;
      await page.locator('svg').evaluate(
        (svg, time) => {
          svg.querySelector('.halo').getAnimations()[0].currentTime = time.glow;
          svg.querySelector('.arrow').getAnimations()[0].currentTime =
            time.pulse;
        },
        { glow, pulse },
      );
      const file =
        name === 'idle' ? `${size}.png` : `toolbar-${name}-${size}.png`;
      await page.screenshot({
        omitBackground: true,
        path: fileURLToPath(new URL(`../public/icon/${file}`, import.meta.url)),
      });
    }
    await page.close();
  }
} finally {
  await browser.close();
}
