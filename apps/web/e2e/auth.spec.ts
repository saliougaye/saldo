import { clientHeaders } from './env';
import { expect, test } from './fixtures';
import {
  alertWith,
  clearSmtp,
  configureSmtp,
  fillIdentity,
  fillInvite,
  linkIn,
  signOut,
  startMailSink,
  withAnotherDevice,
} from './support/auth';
import { addVirtualAuthenticator, unknownCredential } from './support/authenticator';
import { createMember, mintInvite } from './support/members';

test.describe('register with an invite', () => {
  test('the steps are the code, then who, then the passkey (E1)', async ({
    page,
    t,
    authenticator,
  }) => {
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
    await expect(
      page.getByRole('img', { name: t('onboarding.step', { current: 1, total: 3 }) }),
    ).toBeVisible();
    await expect(page.getByText(t('web.auth.artBody'))).toBeVisible();

    await fillInvite(page, t, await mintInvite('Ordine'));
    await expect(page.getByRole('heading', { name: t('web.auth.registerTitle') })).toBeFocused();
    await fillIdentity(page, t, { name: 'Ordine', email: 'ordine@e2e.test' });
    await expect(page.getByRole('heading', { name: t('web.auth.passkeyTitle') })).toBeFocused();
    await expect(
      page.getByText(t('web.auth.passkeyAccount', { name: 'Ordine', email: 'ordine@e2e.test' })),
    ).toBeVisible();

    // «Indietro» goes back one step and keeps what was typed.
    await page.getByRole('button', { name: t('common.back') }).click();
    await expect(page.getByLabel(t('web.auth.emailLabel'))).toHaveValue('ordine@e2e.test');
    await page.getByRole('button', { name: t('common.continue') }).click();
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    expect(await authenticator.credentials()).toHaveLength(1);
  });

  test('a wrong code is refused on the code step, with the focus on the message, and the person can retry (E18)', async ({
    page,
    t,
    authenticator,
  }) => {
    await page.goto('/register');
    await fillInvite(page, t, 'AAAA-BBBB-CCCC-DDDD');
    await expect(alertWith(page, t('web.auth.invalidInviteTitle'))).toBeFocused();
    await expect(page.getByLabel(t('web.auth.inviteLabel'))).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    // Still on the code step, with nothing spent: no passkey was asked for.
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
    expect(await authenticator.credentials()).toHaveLength(0);

    await fillInvite(page, t, await mintInvite('Marta'));
    await fillIdentity(page, t, { name: 'Marta', email: 'marta@e2e.test' });
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    expect(await authenticator.credentials()).toHaveLength(1);
  });

  test('an invite works once: a used code is refused', async ({ browser, page, t }) => {
    const code = await mintInvite('Una volta');

    const first = await browser.newContext({ locale: 'it-IT', extraHTTPHeaders: clientHeaders() });
    const firstPage = await first.newPage();
    await addVirtualAuthenticator(firstPage);
    await firstPage.goto('/register');
    await fillInvite(firstPage, t, code);
    await fillIdentity(firstPage, t, { name: 'Prima', email: 'prima@e2e.test' });
    await firstPage.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(firstPage).toHaveURL(/\/onboarding$/);
    await first.close();

    await page.goto('/register');
    await fillInvite(page, t, code);
    await expect(alertWith(page, t('web.auth.invalidInviteTitle'))).toBeVisible();
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
  });

  test('an invite link fills the code and checks it at once (E2)', async ({ page, t }) => {
    const code = await mintInvite('Link');
    await page.goto(`/register?invite=${encodeURIComponent(code)}`);
    await expect(page.getByRole('heading', { name: t('web.auth.registerTitle') })).toBeVisible();
    await page.getByRole('button', { name: t('common.back') }).click();
    await expect(page.getByLabel(t('web.auth.inviteLabel'))).toHaveValue(code.toUpperCase());
  });

  test('a bad invite link stays on the code step, with the refusal (E2)', async ({ page, t }) => {
    await page.goto('/register?invite=AAAA-BBBB-CCCC-DDDD');
    await expect(alertWith(page, t('web.auth.invalidInviteTitle'))).toBeFocused();
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
  });

  test('an email already in use is refused on the who step, behind a good code (E1, E18)', async ({
    browser,
    page,
    t,
    authenticator,
  }) => {
    const member = await createMember(browser, t, { name: 'Elena', email: 'elena.auth@e2e.test' });
    await member.context.close();

    await page.goto('/register');
    await fillInvite(page, t, await mintInvite('Elena bis'));
    await fillIdentity(page, t, { name: 'Elena bis', email: 'elena.auth@e2e.test' });
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();

    // The refusal comes back to the step that owns the email, with the field marked.
    await expect(alertWith(page, t('web.auth.emailTakenTitle'))).toBeFocused();
    await expect(page.getByRole('heading', { name: t('web.auth.registerTitle') })).toBeVisible();
    await expect(page.getByLabel(t('web.auth.emailLabel'))).toHaveAttribute('aria-invalid', 'true');
    expect(await authenticator.credentials()).toHaveLength(0);
  });

  test('the who step refuses an empty name and an invalid email', async ({ page, t }) => {
    await page.goto('/register');
    await fillInvite(page, t, await mintInvite('Nome'));
    await page.getByRole('button', { name: t('common.continue') }).click();
    await expect(alertWith(page, t('web.auth.nameRequiredTitle'))).toBeFocused();

    await page.getByLabel(t('web.auth.nameLabel')).fill('Nome');
    await page.getByLabel(t('web.auth.emailLabel')).fill('senza-chiocciola');
    await page.getByRole('button', { name: t('common.continue') }).click();
    // `type="email"`: the browser's own validation stops the form before the page's check runs.
    await expect(page.getByLabel(t('web.auth.emailLabel'))).toHaveJSProperty(
      'validity.valid',
      false,
    );
    await expect(page.getByRole('heading', { name: t('web.auth.registerTitle') })).toBeVisible();
    await expect(page.getByRole('heading', { name: t('web.auth.passkeyTitle') })).toHaveCount(0);
  });

  test('a closed passkey window shows one line on the passkey step, and the person can retry (E18)', async ({
    page,
    t,
    authenticator,
  }) => {
    await page.goto('/register');
    await fillInvite(page, t, await mintInvite('Chiusa'));
    await fillIdentity(page, t, { name: 'Chiusa', email: 'chiusa@e2e.test' });

    // What «Annulla» on the browser's prompt does (B13): Chromium rejects with `NotAllowedError`.
    await authenticator.setUserVerified(false);
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(alertWith(page, t('web.auth.cancelledBody'))).toBeFocused();
    await expect(page.getByRole('heading', { name: t('web.auth.passkeyTitle') })).toBeVisible();
    expect(await authenticator.credentials()).toHaveLength(0);

    await authenticator.setUserVerified(true);
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    expect(await authenticator.credentials()).toHaveLength(1);
  });
});

test.describe('passkey sign-in', () => {
  test('the login page has no email field: the button signs in and lands on /home (E3)', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Chiara', email: 'chiara@e2e.test' });
    const { page } = member;
    await signOut(page, t);
    await expect(page.getByRole('heading', { name: t('web.auth.signInTitle') })).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    // The art column says what Saldo offers (E6, 1280 px).
    await expect(page.getByText(t('web.auth.artBody'))).toBeVisible();

    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole('navigation', { name: t('web.shell.mainNav') })).toBeVisible();
    await member.context.close();
  });

  test('a signed-out browser is sent to the login page and comes back to the page it asked for (E5)', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Dario', email: 'dario@e2e.test' });
    const { page } = member;
    await signOut(page, t);
    await page.goto('/profile/passkeys');
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile%2Fpasskeys$/);
    await expect(page.getByRole('heading', { name: t('web.auth.signInTitle') })).toBeVisible();

    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(page).toHaveURL(/\/profile\/passkeys$/);

    // Signed in already: `/login` sends the browser straight to its return path.
    await page.goto('/login?next=%2Fstats');
    await expect(page).toHaveURL(/\/stats$/);
    await member.context.close();
  });

  test('SECURITY GUARD: a return path that leaves the site is ignored, and the sign-in lands on /home', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Nadia', email: 'nadia@e2e.test' });
    const { page } = member;
    await signOut(page, t);
    await page.goto('/login?next=%2F%2Fevil.example%2Fhome');
    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/home$/);
    await member.context.close();
  });

  test('a refused ceremony shows a line under the button, and the person can retry', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Dario', email: 'dario2@e2e.test' });
    const { page, authenticator } = member;
    await signOut(page, t);
    const signIn = page.getByRole('button', { name: t('sync.signIn') });

    // The device holds only a passkey that no account holds: the server turns the assertion down.
    const kept = await authenticator.credentials();
    await authenticator.remove();
    const stranger = await addVirtualAuthenticator(page);
    await stranger.add(unknownCredential());
    await signIn.click();
    await expect(alertWith(page, t('web.auth.genericError'))).toBeFocused();
    await expect(page).toHaveURL(/\/login$/);

    await stranger.remove();
    const own = await addVirtualAuthenticator(page);
    for (const credential of kept) await own.add(credential);
    await signIn.click();
    await expect(page).toHaveURL(/\/home$/);
    await member.context.close();
  });

  // Regression: closing the browser's passkey prompt rejects with `NotAllowedError`.
  // `@simplewebauthn/browser` wraps it as `WebAuthnError` with code
  // `ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY`, and Better Auth's client passes that code on. The person
  // saw the generic alert, not the closed-window message.
  test('a closed passkey prompt shows the one line of the mockup, with the focus on it (E18)', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Dario', email: 'dario3@e2e.test' });
    const { page, authenticator } = member;
    await signOut(page, t);

    // What «Annulla» on the browser's prompt does: the authenticator does not verify the person, and
    // Chromium rejects with `NotAllowedError` (B13).
    await authenticator.setUserVerified(false);
    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(alertWith(page, t('web.auth.cancelledBody'))).toBeFocused();
    await expect(alertWith(page, t('sync.cancelled'))).toHaveCount(0);
    await expect(page).toHaveURL(/\/login$/);

    await authenticator.setUserVerified(true);
    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(page).toHaveURL(/\/home$/);
    await member.context.close();
  });

  test('the frame keeps the art column at 1024 px and hides it below 900 px (E6)', async ({
    page,
    t,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/login');
    await expect(page.getByText(t('web.auth.artBody'))).toBeVisible();

    await page.setViewportSize({ width: 834, height: 1112 });
    await expect(page.getByText(t('web.auth.artBody'))).toBeHidden();
    await expect(page.getByRole('button', { name: t('sync.signIn') })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText(t('web.auth.artBody'))).toBeHidden();
    await expect(page.getByRole('button', { name: t('sync.signIn') })).toBeVisible();
  });
});

test.describe('passkeys in Profile', () => {
  test('add a second passkey, rename one, delete one, and the last one cannot be deleted', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Irene', email: 'irene@e2e.test' });
    const { page, authenticator } = member;
    // Redesign 3.6: each row has its own «Rinomina …» and «Elimina …»; nothing opens a panel.
    const main = page.getByRole('main');
    const deletes = main.getByRole('button', {
      name: new RegExp(`^${t('web.passkeys.deleteRow', { name: '' }).trim()} `),
    });
    const renames = main.getByRole('button', {
      name: new RegExp(`^${t('web.passkeys.renameRow', { name: '' }).trim()} `),
    });

    await page.goto('/profile/passkeys');
    await expect(deletes).toHaveCount(1);

    // The only passkey: its «Elimina» is off, and the page says why.
    await expect(deletes.first()).toBeDisabled();
    await expect(page.getByText(t('web.passkeys.lastOneNote'))).toBeVisible();

    const { second, restore } = await withAnotherDevice(page, authenticator);
    await page.getByRole('button', { name: t('web.passkeys.add') }).click();
    await expect(deletes).toHaveCount(2);
    expect(await second.credentials()).toHaveLength(1);
    await restore();
    await expect(deletes.first()).toBeEnabled();

    // Rename in place: the form takes the row, and the row comes back with the new name.
    await renames.first().click();
    await main.getByLabel(t('web.passkeys.nameLabel'), { exact: true }).fill('Portatile');
    await main.getByRole('button', { name: t('common.save') }).click();
    await expect(page.getByText(t('transactions.changesSaved'))).toBeVisible();
    await expect(
      main.getByRole('button', { name: t('web.passkeys.renameRow', { name: 'Portatile' }) }),
    ).toBeVisible();

    await main
      .getByRole('button', { name: t('web.passkeys.deleteRow', { name: 'Portatile' }) })
      .click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(t('web.passkeys.deleteTitle'));
    await dialog.getByRole('button', { name: t('common.delete') }).click();
    await expect(dialog).toHaveCount(0);
    await expect(deletes).toHaveCount(1);
    await expect(deletes.first()).toBeDisabled();
    await member.context.close();
  });
});

test.describe('recovery', () => {
  test('a server that sends no mail says that recovery is unavailable', async ({ page, t }) => {
    await page.goto('/login');
    // The link to /recover shows only where mail works.
    await expect(page.getByRole('link', { name: t('web.auth.recoverLink') })).toHaveCount(0);

    await page.goto('/recover');
    await expect(alertWith(page, t('web.auth.recoverOffTitle'))).toBeVisible();
    await page.getByRole('link', { name: t('web.auth.backToSignIn') }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('a lost passkey: the link in the mail signs in once and asks for a new passkey', async ({
    browser,
    t,
  }) => {
    test.slow();
    const sink = await startMailSink();
    try {
      await configureSmtp(browser, t, sink.port);
      const email = 'lia@e2e.test';
      const member = await createMember(browser, t, { name: 'Lia', email });
      const { page, authenticator } = member;

      // Recovery mails only a verified address: follow the link of the verification mail first.
      const verification = await sink.waitFor(email, /verify-email/);
      await page.goto(linkIn(verification));
      await expect(page).toHaveURL(/\/email-verified/);

      // The passkey is gone with the device.
      await authenticator.remove();
      await signOut(page, t);
      await page.getByRole('link', { name: t('web.auth.recoverLink') }).click();
      await expect(page.getByRole('heading', { name: t('web.auth.recoverTitle') })).toBeVisible();
      await page.getByLabel(t('web.auth.emailLabel')).fill(email);
      await page.getByRole('button', { name: t('web.auth.recoverSubmit') }).click();
      // B10: the sent state has its own heading, which takes the focus, and names the typed address.
      await expect(
        page.getByRole('heading', { name: t('web.auth.recoverSentTitle') }),
      ).toBeFocused();
      await expect(page.getByText(t('web.auth.recoverSentBody', { email }))).toBeVisible();

      const recovery = await sink.waitFor(email, /recover\/confirm/);
      const link = linkIn(recovery);
      // Opening the link spends nothing: a person presses the button.
      await page.goto(link);
      await expect(
        page.getByRole('heading', { name: t('web.auth.recoverConfirmTitle') }),
      ).toBeVisible();
      await page.getByRole('button', { name: t('web.auth.recoverConfirmButton') }).click();
      await expect(page).toHaveURL(/\/profile\/passkeys\?recovered/);
      await expect(alertWith(page, t('web.passkeys.recoveredTitle', { email }))).toBeVisible();

      // The link is spent: the same address sends the person back to ask for a new one.
      await signOut(page, t);
      await page.goto(link);
      await page.getByRole('button', { name: t('web.auth.recoverConfirmButton') }).click();
      await expect(page).toHaveURL(/\/recover\?error=/);
      await expect(alertWith(page, t('web.auth.recoverExpiredTitle'))).toBeVisible();
      await member.context.close();
    } finally {
      await clearSmtp(browser, t);
      await sink.close();
    }
  });
});

test.describe("the phone's browser page", () => {
  test('registers in the same order at phone width and hands back to the app (E16)', async ({
    page,
    t,
    authenticator,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/auth/mobile?redirect_uri=saldo%3A%2F%2Fauth&state=e2e-state&mode=register');
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
    // E6: no art column at phone width.
    await expect(page.getByText(t('web.auth.artBody'))).toBeHidden();

    await fillInvite(page, t, await mintInvite('Telefono'));
    await fillIdentity(page, t, { name: 'Telefono', email: 'telefono@e2e.test' });
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    // The page mints the one-time token and opens `saldo://…`, which the test browser cannot follow.
    await expect(page.getByRole('heading', { name: t('web.auth.mobileDoneTitle') })).toBeVisible();
    expect(await authenticator.credentials()).toHaveLength(1);
  });
});
