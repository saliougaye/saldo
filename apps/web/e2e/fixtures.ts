import { test as base, type Page } from '@playwright/test';
import { catalogs, makeTranslator, type Translate } from '@saldo/i18n';
import { clientHeaders } from './env';
import { addVirtualAuthenticator, type VirtualAuthenticator } from './support/authenticator';

interface Fixtures {
  /** The catalog of the project's `locale`: the suite reads copy from the app's own keys, never from literals. */
  t: Translate;
  /** A passkey authenticator that approves by itself, attached to `page`. */
  authenticator: VirtualAuthenticator;
}

interface WorkerFixtures {
  /** Set up once for each worker: `goto` and `reload` wait for the streamed sections. */
  streamedLoads: undefined;
}

/**
 * A page load streams: React keeps each section that comes after the shell in a hidden `<div id="S:…">` at the end
 * of the body, and moves it into place on a later frame. Until then a `getByText` finds that section twice and
 * fails in strict mode. A load is done when no hidden segment is left.
 */
async function waitForStreaming(page: Page): Promise<void> {
  // A section that never arrives fails here, with this call in the error, and not later on an assertion.
  await page.waitForFunction(
    () => document.querySelector('[hidden][id^="S:"]') === null,
    undefined,
    {
      timeout: 15_000,
    },
  );
}

let patched = false;

/** `goto` and `reload` of every page, also the pages of `createMember`, wait for the streamed sections. */
function patchLoads(proto: Page): void {
  if (patched) return;
  patched = true;
  const goto = proto.goto;
  const reload = proto.reload;
  proto.goto = async function (this: Page, ...args: Parameters<Page['goto']>) {
    const response = await goto.apply(this, args);
    await waitForStreaming(this);
    return response;
  };
  proto.reload = async function (this: Page, ...args: Parameters<Page['reload']>) {
    const response = await reload.apply(this, args);
    await waitForStreaming(this);
    return response;
  };
}

export const test = base.extend<Fixtures, WorkerFixtures>({
  streamedLoads: [
    async ({ browser }, use) => {
      const context = await browser.newContext();
      patchLoads(Object.getPrototypeOf(await context.newPage()) as Page);
      await context.close();
      await use(undefined);
    },
    { scope: 'worker', auto: true },
  ],
  // A caller address for each test, so the auth rate limit never counts one test against another.
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the fixtures from the pattern.
  extraHTTPHeaders: async ({}, use) => {
    await use(clientHeaders());
  },
  t: async ({ locale }, use) => {
    const language = (locale ?? 'it').slice(0, 2);
    await use(makeTranslator(catalogs[language as keyof typeof catalogs] ?? catalogs.it));
  },
  authenticator: async ({ page }, use) => {
    const authenticator = await addVirtualAuthenticator(page);
    await use(authenticator);
  },
});

export { expect } from '@playwright/test';
