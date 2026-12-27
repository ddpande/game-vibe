// Playwright: the single-file build opened from disk, driven through the
// game-state hook (src/hook.ts). npm run smoke runs only the @boot test.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const config = JSON.parse(readFileSync('data/config.json', 'utf8'));
interface Night { score: number; level: number; cat: { z: number; s: number; hp: number }; build: Record<string, number> }
const build = (query: string): string => `${pathToFileURL(resolve('dist-single/index.html')).href}?${query}`;

/** Opens the build and collects every page error and console error. */
async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(build(query));
  // Until the game installs its hook, window.game is the canvas (an element's id is a window
  // property), so wait for the hook itself: a library may start after the page has loaded.
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  return errors;
}

test('boots to the title screen with no errors @boot', async ({ page }) => {
  const errors = await open(page, 'manual=1');
  expect(await page.evaluate(() => window.game!.scene)).toBe('title');
  const size = await page.locator('#game').boundingBox();
  expect(size && size.width > 0 && size.height > 0).toBe(true);
  expect(errors).toEqual([]);
});

test('running smashes the first pigeons and earns a card, and the same seed repeats it exactly', async ({ page }) => {
  // ?manual=1 stops the loop, so only step() moves the game: one mechanism, no fake clock.
  async function run(): Promise<{ scenes: string[]; ran: number; state: Night }> {
    await open(page, 'manual=1&seed=1&render=cheap');
    return page.evaluate(() => {
      const g = window.game!, night = (): Night => g.state as Night, scenes: string[] = [];
      g.press('Enter'); g.step(1, false); scenes.push(g.scene);
      const z0 = night().cat.z;
      g.hold('KeyW', true); g.step(150, false); g.hold('KeyW', false); scenes.push(g.scene);
      const ran = Math.abs(night().cat.z - z0);
      g.press('Digit1'); g.step(1); scenes.push(g.scene);
      return { scenes, ran, state: JSON.parse(JSON.stringify(night())) as Night };
    });
  }
  const first = await run();
  expect(first.scenes).toEqual(['play', 'levelup', 'play']);
  expect(first.ran).toBeGreaterThan(config.jog_speed.value);
  expect(first.state.score).toBe(3);
  expect(first.state.level).toBe(2);
  expect(first.state.cat.hp).toBe(config.health.value);
  expect(Object.values(first.state.build)).toEqual([1]);
  expect(await run()).toEqual(first);
});
