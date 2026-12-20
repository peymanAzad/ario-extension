import { readFile } from 'node:fs/promises';
import { env } from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { chromium } from 'playwright';

// Run with Node and Playwright Chromium, or set CHROME_PATH to a local Chrome.
// Extension builds use the generated PNGs and do not require a browser.
const css = await readFile(new URL('icon.css', import.meta.url), 'utf8');
const frames = [
  { name: 'glow-low', glow: 95, pulse: 0 },
  { name: 'glow-mid', glow: 185, pulse: 0 },
  { name: 'active', glow: 280, pulse: 0 },
  { name: 'received-rise', glow: 160, pulse: 72 },
  { name: 'received-peak', glow: 280, pulse: 166 },
  { name: 'received-fall', glow: 200, pulse: 322 },
];
const browser = await chromium.launch({ executablePath: env.CHROME_PATH });
try {
  const page = await browser.newPage();
  await page.setContent(`
    <style>${css}</style>
    <svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="green">
          <stop offset="15%" stop-color="#60d99b" />
          <stop offset="100%" stop-color="#60d99b" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect class="tile" x="1.75" y="1.75" width="12.5" height="12.5" rx="3.5" />
      <ellipse class="halo" cx="8" cy="7.3" rx="5.8" ry="5.1" fill="url(#green)" />
      <path class="arrow" d="M8 4.85v4.65m-2.25-2.25L8 9.5l2.25-2.25" />
      <path class="tray" d="M5.35 11.05h5.3" />
    </svg>
  `);
  for (const size of [16, 32]) {
    await page.setViewportSize({ width: size, height: size });
    for (const { name, glow, pulse } of frames) {
      await page.locator('svg').evaluate(
        (svg, time) => {
          svg.querySelector('.halo').getAnimations()[0].currentTime = time.glow;
          svg.querySelector('.arrow').getAnimations()[0].currentTime =
            time.pulse;
        },
        { glow, pulse },
      );
      await page.screenshot({
        omitBackground: true,
        path: fileURLToPath(
          new URL(
            `../public/icon/toolbar-${name}-${size}.png`,
            import.meta.url,
          ),
        ),
      });
    }
  }
} finally {
  await browser.close();
}
