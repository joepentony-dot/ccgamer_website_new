// From the repo root run node tests/browser/ccg-install-tablet.cjs with Playwright.
// Synthetic prompt events exercise the controls. Only a device can verify its launcher.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { resolve, sep } = require('node:path');

const origin = 'https://ccg.test';
const routes = [
  [360, 'Android Mobile', 'android-install'],
  [768, 'X11; Linux x86_64', 'install-steps'],
  [1024, 'iPad AppleWebKit Safari', 'apple-install'],
  [1440, 'Windows NT 10.0', 'desktop-install']
];

async function verify(browser, width, userAgent, target) {
  const page = await browser.newPage({
    userAgent, viewport: { width, height: 960 }, hasTouch: width < 1440, serviceWorkers: 'block'
  });
  page.setDefaultTimeout(20000);
  const errors = [];
  await page.addInitScript(() => {
    localStorage.setItem('ccg_pwa_public_visits', '2');
    // Keep the no-API fixture deterministic even on newer test browsers.
    Object.defineProperty(navigator, 'install', { value: undefined, configurable: true });
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const path = resolve('.' + url.pathname);
    const local = url.origin === origin && path.startsWith(resolve('.') + sep) &&
      /^\/(install-app\.html|manifest\.webmanifest|resources\/(css|images)\/[\w.-]+|js\/ccg-(nav-core|pwa|pwa-visible-install)\.js)$/.test(url.pathname);
    return local && existsSync(path) ? route.fulfill({ path }) : route.abort();
  });
  await page.goto(origin + '/install-app.html');
  await page.locator('body').evaluate(body => body.dataset.ccgMode = 'c64');
  const button = page.locator('[data-ccg-pwa-install-action]');
  const status = page.locator('[data-ccg-pwa-status]');
  assert.equal(await button.textContent(), 'View install steps');
  assert(await button.isVisible());
  assert.equal(await page.locator('script[src="/js/ccg-pwa-visible-install.js"]').count(), 1);
  assert(await page.evaluate(() => window.CCG_PWA_READY));
  assert(await page.evaluate(() => [...document.querySelectorAll('main, main article, main .ccg-btn')]
    .every(el => el.scrollWidth <= el.clientWidth + 1)));
  for (let i = 0; i < 2; i++) {
    await button.click();
    assert.equal(await page.evaluate(() => document.activeElement.id), target);
  }
  await page.locator('a[href="#missing-install"]').click();
  await page.waitForURL('**/install-app.html#missing-install');
  assert.match(await page.locator('#missing-install').innerText(), /Desktop site/i);
  assert.equal(await page.locator('#missing-install a').first().getAttribute('href'), '/home.html');
  if (width === 768) {
    await page.clock.install();
    for (const outcome of ['dismissed', 'error', 'accepted', 'installed']) {
      await page.evaluate(result => {
        window.promptCalls = 0;
        const event = new Event('beforeinstallprompt', { cancelable: true });
        event.prompt = async () => {
          window.promptCalls++;
          if (result === 'error') throw new Error('prompt unavailable');
          if (result === 'installed') window.dispatchEvent(new Event('appinstalled'));
        };
        event.userChoice = Promise.resolve({ outcome: result === 'installed' ? 'accepted' : result });
        window.dispatchEvent(event);
      }, outcome);
      assert.equal(await button.textContent(), 'Install CCG App');
      if (outcome === 'dismissed') {
        await page.clock.fastForward(10000);
        assert.equal(await page.locator('.ccg-pwa-panel--install').count(), 0);
      }
      await button.click();
      assert.equal(await page.evaluate(() => window.promptCalls), 1);
      if (outcome === 'installed') {
        assert(await button.isDisabled());
        assert.match(await status.textContent(), /confirmed/);
      } else {
        assert.equal(await button.textContent(), 'View install steps');
        assert.match(await status.textContent(), { dismissed: /cancelled/, error: /couldn’t open/, accepted: /Request accepted/ }[outcome]);
        await button.click();
        assert.equal(await page.evaluate(() => window.promptCalls), 1);
      }
    }
  }
  if (width === 360 || width === 1440) {
    await page.evaluate(fail => {
      window.calls = [];
      Object.defineProperty(navigator, 'install', { value: async (...args) => {
        window.calls.push([args.length, navigator.userActivation.isActive]);
        await window.CCGPWAInstall.requestInstall();
        if (fail) throw new DOMException('Unavailable', 'AbortError');
      } });
      window.CCGPWAInstall.refresh();
      const event = new Event('beforeinstallprompt', { cancelable: true });
      event.prompt = async () => { window.calls.push('second prompt'); };
      window.dispatchEvent(event);
    }, width === 360);
    assert.equal(await button.textContent(), 'Install or open CCG');
    assert.deepEqual(await page.evaluate(() => window.calls), []);
    await button.click();
    assert.match(await status.textContent(), width === 360 ? /didn’t complete/ : /installed or opened/);
    assert.equal(await page.evaluate(() => window.CCGPWAInstall.isInstalled()), false);
    assert.equal(await button.textContent(), 'View install steps');
    await button.click();
    assert.deepEqual(await page.evaluate(() => window.calls), [[0, true]]);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Passed', width, target);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    for (const args of routes) await verify(browser, ...args);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
