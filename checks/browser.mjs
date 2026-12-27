// Browser checks: audience tasks, mobile layout, and accessibility.
// Usage: node checks/browser.mjs [baseUrl]
import { chromium } from 'playwright-core';
import { AxeBuilder } from '@axe-core/playwright';

const base = process.argv[2] ?? 'http://localhost:4321';
const executablePath = process.env.CHROME_PATH ?? '/usr/local/bin/google-chrome';
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
const failures = [];
const expect = (ok, msg) => { if (!ok) failures.push(msg); };

const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await desktop.newPage();
page.on('pageerror', (e) => failures.push(`Page error: ${e.message}`));

// Each task starts on Home and must finish within two clicks.
const tasks = [
  ['open the CV PDF', async () => {
    const href = await page.locator('main').getByRole('link', { name: 'CV (PDF)' }).getAttribute('href');
    const res = await page.request.get(base + href);
    return res.ok() && res.headers()['content-type'].includes('pdf');
  }],
  ['find a paper by topic', async () => {
    await page.getByRole('link', { name: 'AI and assessment in higher education' }).click();
    await page.waitForURL(/\/topics\/ai-and-assessment\//);
    return (await page.locator('.pub').count()) > 0;
  }],
  ['find a policy brief', async () => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Policy' }).click();
    await page.locator('.jump').getByRole('link', { name: 'Policy briefs' }).click();
    return page.locator('#policy-briefs + .prose a').first().isVisible();
  }],
  ['find course materials', async () => {
    await page.getByRole('link', { name: 'Courses and open materials' }).click();
    return page.locator('a[href="https://econ2200.netlify.app/"]').isVisible();
  }],
  ['open MyMeritGuide', async () => {
    await page.locator('main').getByRole('link', { name: 'MyMeritGuide' }).click();
    return (await page.getByRole('link', { name: 'Open MyMeritGuide' }).getAttribute('href')) === 'https://mymeritguide.com/';
  }],
];
for (const [name, run] of tasks) {
  await page.goto(base + '/');
  expect(await run().catch((e) => (failures.push(e.message), false)), `Task failed: ${name}`);
}

await page.goto(base + '/research/');
const total = await page.locator('#pub-list .pub:visible').count();
await page.getByRole('button', { name: 'Reproducibility' }).click();
expect((await page.locator('#pub-list .pub:visible').count()) < total, 'Topic filter did not narrow the list');
await page.getByRole('button', { name: 'All' }).click();
expect((await page.locator('#pub-list .pub:visible').count()) === total, 'Topic filter did not reset');

await page.goto(base + '/book/cv/publications/');
await page.waitForURL(/\/research\/$/).catch(() => failures.push('Legacy redirect failed'));

await page.goto(base + '/writing/2026-09-12-stop-policing-ai-use/');
const player = page.frameLocator('iframe.reading-player');
await player.locator('#play:not([disabled])').waitFor({ timeout: 10000 }).catch(() => failures.push('Reading player did not load'));

const mobile = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
const phone = await mobile.newPage();
await phone.goto(base + '/');
for (const sel of ['.hero h1', '.hero .role', '.hero .statement']) {
  const box = await phone.locator(sel).boundingBox();
  expect(box && box.y + box.height <= 667, `${sel} is below the fold on mobile`);
}
await phone.getByRole('button', { name: 'Menu' }).click();
await phone.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Research' }).click();
await phone.waitForURL(/\/research\/$/);

const routes = ['/', '/research/', '/topics/', '/topics/ai-and-assessment/', '/policy/', '/teaching/', '/tools/', '/writing/', '/cv/',
  '/policy/notes/2023-05-01-pdmp-opioid-prescribing/', '/writing/2025-10-19-eye-for-eye/', '/writing/2026-08-31-economics-minor/', '/writing/2025-07-27-meaning-of-life/'];
for (const r of routes) {
  await phone.goto(base + r);
  expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Horizontal overflow on ${r}`);
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(base + r);
    const { violations } = await new AxeBuilder({ page }).exclude('iframe').analyze();
    for (const v of violations.filter((v) => ['serious', 'critical'].includes(v.impact))) {
      failures.push(`${r} (${scheme}): ${v.id} ${v.nodes[0].target}`);
    }
  }
}

await browser.close();
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('Browser checks passed.');
