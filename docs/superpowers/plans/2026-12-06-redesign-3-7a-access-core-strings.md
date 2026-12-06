# Redesign v2 — 3.7a Access: core rules, strings and spec Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add every `@saldo/core` rule and every `@saldo/i18n` string that redesign v2 feature 3.7 (Sign in,
register, first run, `docs/redesign.md` 3.7) needs on the web and on the phone. Amend the POC spec where the design
wins (C17). This plan changes no screen.

**Architecture:** Five small core modules. `firstRun.ts` gives the steps of the first run for each platform and
path, their dot numbers and the action of each button. `firstRunDraft.ts` gives the four account tiles, the defaults
and the name that follows the type. `views/firstRunSummary.ts` gives what the web preview and the «Tutto pronto»
screen of both apps show. `registerSteps.ts` moves the register step order and the error owner from the web app to
core, in the new order (invite first). `returnPath.ts` checks the `?next=` path after a sign-in. `cycle.ts` gets the
day choices of the cycle grids. `seed.ts` lets the first account take the colour of its type.

**Tech Stack:** TypeScript strict, Vitest, `@saldo/core`, `@saldo/i18n`.

**Branch:** `redesign/3-7-access` (already checked out). Do not push.

**Order:** This plan is first. Plan 3.7b (web sign in, recover, register, the shared `AuthSplit` frame) comes next.
Then 3.7c (web first run and setup) and 3.7d (phone first run) run in parallel in the same checkout. Plan 3.7e
(cleanup and docs) is last.

**Source of the screens:** the mockup `docs/design/redesign-v2/accesso.html`, sources in
`docs/design/redesign-v2/.src-accesso/accesso.js` (gitignored: the folder can be missing on your machine). Only the
`split` variant counts (`accesso.js:5`). The spec and this plan carry every value that the code needs.

## Rules for this plan

- **Allowed paths.** Change only these paths. If a step needs another path, stop and report.
  - `packages/core/src/**`
  - `packages/i18n/src/locales/*.ts`
  - `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`
  - this plan file (tick the boxes, fill «Reused keys» and «Report»)
- **Commits.** Commit with a pathspec only: `git commit -m "…" -- <paths>`. A new file needs `git add -- <path>`
  first. Do not use `git add -A`, `git commit -a`, `git stash`, `git reset`, `git checkout`, `git restore`. Other
  agents can work in the same checkout. End each message with the trailer
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (a second `-m`). Do not push.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **One test file.** `pnpm --filter @saldo/core test -- <name>` runs the whole suite. To run one file, use
  `pnpm --filter @saldo/core exec vitest run <path>`.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run the gates unfiltered, with
  `rtk proxy`. If you do not have `rtk`, drop the `rtk proxy` prefix.

## Decisions

Decided by the user (do not ask again):

- 2026-12-06: web CSV import and web recurrence editing are in scope; web `/profile` opens on Preferenze.
- 2026-12-06: «Annulla» window is 60 s (`UNDO_WINDOW_MS`); archived accounts are out of net worth; account
  «Entrate»/«Uscite» exclude transfers.

The planner took these decisions on 2026-12-06. **The user has not confirmed them yet.** If the user changes one,
the plans change with it. Q and C numbers refer to the 3.7 gap analysis.

- **E1 Register order = design (C1).** Invite code → name and email → passkey, on `/register` and on the phone's
  browser page `/auth/mobile`. The invite check stays on the server, before the email check. So «email already used»
  shows only behind a valid code and the existing rate limit. No early email check through tRPC.
- **E2 `/register?invite=CODE` (Q11).** Fill step 1 and check the code at once. A good code opens step 2. A bad code
  shows the refusal on step 1.
- **E3 Login (Q1, Q2, C2, C3, C14, Q10).** No email field, no Rocky. The button opens the passkey prompt. The version
  and the host stay as one small line under the form column. No welcome toast. Amend POC §17.1.1, §17.1.4, §17.1.7
  and D26.
- **E4 Recovery copy (Q9, C9).** Keep 15 minutes and «verified address only» (the real behaviour of the server). One
  answer for every address. Take the titles, the layout and the `{{email}}` of the design.
- **E5 Return path (Q12).** `sessionGate` adds `?next=` for app paths only. `/login` and `/register` follow it after
  a core check: same origin, starts with `/`, not `//`, not `/login`, `/register` or `/setup`, no backslash. Default
  `/home`. Guard tests for open redirect.
- **E6 Split layout (C16, Q16).** One shared `AuthSplit` (form column + art or preview column) for login, recover,
  register, setup and first run. 1280 and 1024 px: two columns. Below 900 px: one column; the art column hides; the
  first-run preview becomes a small card above the form or hides. 390 px: the phone frame.
- **E7 First-run steps (C8), both apps.** How to start (fresh / import / restore) → period → cycle day (only when the
  period is the pay cycle) → first account → balance → categories → done → Home with «Per iniziare». The phone keeps
  its app-only steps (welcome, server, permissions): categories («Continua») → permissions («Inizia», writes) → done
  («Vai alla Home») (Q7). The phone keeps the §6.40 first-run intro after done (Q8).
- **E8 Default period = `month` (Q3, C4).**
- **E9 Cycle days 1–28 (Q18, C5).** `CYCLE_START_DAY_MAX`. The server schema stops accepting 29–31 (plan 3.7c). No
  hard-coded 28 in the apps.
- **E10 Account types in the first run = 4 tiles (Q4, C7).** Checking, debit card, cash, savings. A credit card stays
  in «Nuovo conto». The name follows the type until the user types one (core rule, both apps).
- **E11 Categories = the spec set of 12, all selected (Q5, C6).** The seed ids and §4.2 stay. Chip layout of the
  design.
- **E12 Restore on the web (Q6, C11).** Show the row. A tap shows one sentence: the restore happens in the phone app.
  No server restore.
- **E13 Web import in the first run (Q17, C12).** As on the phone: period → currency → file → columns and preview →
  balances → done, written in one transaction by the finish procedure (plan 3.7c).
- **E14 `/setup` (Q13, Q14, C13).** Restyle it in `AuthSplit`. Keep its four steps and strings. Move the server step
  to a tRPC procedure without a session, with the `setupNeeded` guard inside. Close the race of two first admins
  (plan 3.7c).
- **E15 Onboarding and consent off Server Actions.** Onboarding finish → tRPC (3.7c). Consent → tRPC in 3.7e, with no
  visual change. Cookie-setting auth routes stay route handlers.
- **E16 Phone sign in and register (C15).** They stay on the browser page `/auth/mobile` (POC §9.3), restyled with
  the same frame and the E1 order. No native Expo sign-in screens.
- **E17 Marketing site.** It shows no sign-in or onboarding screen. Nothing to change.
- **E18 Error states.** Wrong invite code, email already used, passkey window closed: each one an inline message on
  its step with the design's copy, the focus on the message, and a Playwright case each.
- **E19 Test helpers.** 14 Playwright specs use `createMember` / `finishOnboarding`: change the helpers in the plan
  that changes the screens, and run the full suite.

Lessons from the 3.3–3.6 reviews, for every 3.7 plan:

- Every write: session scoping, a cross-user test on a row that WOULD succeed for its owner, `expectedUpdatedAt` →
  `CONFLICT` where rows are edited. Unauthenticated procedures (setup, register steps) get a rate limit and guard
  tests.
- Never trust a server field that the client chose. Sign it or derive it again.
- URL parameters are lenient: a bad value is ignored, not a failed query.
- The prefetch input is the island query input (React #419 otherwise). No query key changes on a plain UI click.
- Focus goes to the step heading on each step and back to the trigger on close. An error message gets the focus.
- Phone: the hidden-amounts mode covers every money string (balance step, «Tutto pronto»).
- No rule in an app or in two apps: step order, name that follows the type, safe `next` path, cycle bounds → core.
- Each app plan lists the i18n keys that stop being read. Only the cleanup plan deletes them.
- A client island gets only the string groups it reads (`apps/web/src/i18n/*Messages.ts`). Add new keys there, or the
  page shows raw keys (3.6i lesson).
- `pnpm --filter web e2e -- <spec>` runs the whole suite. Pass the spec without `--` (3.6i lesson).

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **A1 One step list.** `firstRunSteps` gives one list for each platform and path. «Come vuoi iniziare?» is dot 1,
  as in the mockup (`dots(L.length-1, S.step)`). «Tutto pronto» has no dot. The import step «file» holds File →
  Colonne → Anteprima as an inner wizard on both apps (the phone's `ImportWizard`, the web's 3.6e steps), so the
  dots count it once.
- **A2 The write.** The step before «Tutto pronto» writes, and its button reads «Inizia» (`firstRunStepAction` →
  `'finish'`). «Tutto pronto» has no «Indietro»: the write is done.
- **A3 The name that follows the type** uses the «Nome» placeholders of «Nuovo conto» (redesign 3.5,
  `accounts.namePlaceholder.<type>`): «Conto principale», «Bancomat», «Contanti», «Conto deposito». The mockup's
  «Carta» for the debit card becomes «Bancomat», so one type has one default name in the app. An empty name at the
  write takes the same default (`firstRunAccountName`). `seed.firstAccount` stops being read.
- **A4 Tile labels** reuse `accountTypes.*` («Conto», «Carta di debito», «Contanti», «Risparmi»), as «Che conto vuoi
  aggiungere?» of redesign 3.5 does. The mockup's «Conto corrente», «Carta» and «Risparmio» are not added.
- **A5 The preview figure.** On the first day Home shows «Rimasto da spendere» as a faint 0: the period has no row
  (`summarizePeriod`, `HomeRemaining` state `empty`). The preview shows the same, not the balance of the mockup. The
  balance shows on the account row of the preview. The mockup's fixed «giorno 1» becomes the real day
  (`home.dayOf`). Category icons in seed order, at most 8, then «+N».
- **A6 The first account's colour** is the colour of its type (`accountTypeColorIndex` of `@saldo/ui`), as the tile
  shows. `onboardingSeed` gets an optional `colorIndex`. Without it the colour stays 0, so today's callers do not
  change.
- **A7 «Tutto pronto» of the import path** says «{n} transazioni importate, periodo dal … al …»
  (`onboarding.doneImportBody_*`). The mockup does not draw it.
- **A8 Safe return path.** An allow-list of the seven app prefixes (the matcher of `apps/web/proxy.ts`). It refuses a
  `.` or `..` segment, `//` in the path, a backslash, an ASCII control character or space, and more than 512
  characters. The query and the hash stay.
- **A9 Register steps move to core** (`registerSteps.ts`) with the error owner. An unknown code stays on the passkey
  step. The owner table is a `Map`, so a code such as `toString` has no owner.
- **A10 Strings.** The button keeps `sync.signIn` «Accedi con passkey» (the mockup's «Accedi con la passkey» differs
  by one word, and the phone's server step reads the same key). `web.auth.recoverSent` stays as it is: the new
  `recoverSentBody` with `{{email}}` replaces it in 3.7b, so the recover page never shows a raw `{{email}}` between
  two plans. Five values change: `recoverLink`, `recoverTitle`, `recoverBody` (keeps «verificata», E4) in all
  catalogs, `recoverSubmit` and `backToSignIn` in `it` only.
- **A11 Client string groups.** 3.7b creates `apps/web/src/i18n/authMessages.ts`. 3.7c creates
  `apps/web/src/i18n/onboardingMessages.ts`. «Interfaces» lists what each one must carry.
- **A12 Stale step numbers.** POC §4.2 (heading and one sentence), §5.2 (one sentence) and the §6 route tree name
  steps that E7 changes. Each gets a one-line fix.
- **A13 Not in this plan.** The TRPC spec §07 («What stays») and the CSRF bullet of POC §17.1.4 change in 3.7e, when
  the last Server Action goes.
- **A14 Cycle day choices.** `CYCLE_START_DAY_CHOICES` (1–28). `assertCycleStartDay` keeps 1–31: a synced row from
  an older build can hold 29–31 (3.6 A10).
- **A15 Period kind order.** The first run lists the kinds in `PERIOD_KINDS` order (month, week, cycle, year), as
  Profilo does (§6.8). The mockup's order (month, cycle, week, year) is not taken.

## File structure

| Path | Change |
| --- | --- |
| `packages/i18n/src/locales/{it,en,de,es,fr,pt,sv}.ts` | Modify: 21 new keys (23 leaves), 5 new values. |
| `packages/core/src/cycle.ts` | Modify: `CYCLE_START_DAY_CHOICES`. |
| `packages/core/src/seed.ts` | Modify: optional `colorIndex` of the first account. |
| `packages/core/src/firstRun.ts` (+ test) | Create: steps, dot numbers, button actions. |
| `packages/core/src/firstRunDraft.ts` (+ test) | Create: account tiles, defaults, name that follows the type. |
| `packages/core/src/views/firstRunSummary.ts` (+ test) | Create: the preview and «Tutto pronto». |
| `packages/core/src/registerSteps.ts` (+ test) | Create: register order, navigation, error owner. |
| `packages/core/src/returnPath.ts` (+ test) | Create: the safe `next` path. |
| `packages/core/src/index.ts` | Modify: exports. |
| `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` | Modify: D26, §4.2, §5.2, §6, §6.29, §6.40, §9.3, §17.1.1, §17.1.3, §17.1.4, §17.1.7. |

---

### Task 1: Strings

**Files:**
- Modify: `packages/i18n/src/locales/{it,en,de,es,fr,pt,sv}.ts`

- [x] **Step 1: Know the keys that exist**

Do not add a key for a text that the catalogs already have. Plans 3.7b–3.7d read these existing keys:

| Use | Existing key |
| --- | --- |
| Sign in | `web.auth.signInTitle`, `web.auth.signInBody`, `sync.signIn` (button), `web.auth.crossDeviceHint`, `web.auth.or`, `web.auth.cancelledBody` (closed prompt), `web.auth.closedTitle`, `web.auth.closedBody` |
| Register | `web.auth.inviteTitle`, `inviteBody`, `inviteLabel`, `inviteHint`, `registerTitle`, `registerBody`, `nameLabel`, `emailLabel`, `emailPlaceholder`, `emailHint`, `passkeyTitle`, `passkeyBody`, `passkeyAccount`, `passkeyButton`, `passkeyPhoneHint`, `haveAccount`, `signInLink`, `emailTakenTitle`, `emailTakenBody`, `invalidInviteTitle`, `invalidInviteBody`, `nameRequiredTitle`, `nameRequiredBody`, `emailInvalid`, `genericError`, `mobile*`, `handoffFailed*` (all under `web.auth`) |
| Recover | `web.auth.recoverRateLimited`, `recoverOff*`, `recoverExpired*`, `recoverConfirm*`, `recoverMobileHint` |
| Dots, buttons | `onboarding.step` («Passo {{current}} di {{total}}»), `common.back`, `common.continue`, `common.start` («Inizia»), `common.change` («Cambia») |
| First run | `onboarding.startTitle`, `startBody`, `startFresh`, `startFreshHint`, `startImport`, `startImportHint`, `startRestore`, `startRestoreHint`, `periodTitle`, `periodBody`, `periodTimeline`, `cycleTitle`, `cycleBody`, `cycleTimeline`, `accountTitle`, `accountBody`, `accountName`, `accountNamePlaceholder`, `balanceTitle`, `balanceBody`, `accountBalance`, `categoriesTitle`, `categoriesBody`, `categoriesSelected`, `importCurrencyTitle`, `importCurrencyBody`, `importFileTitle`, `importFileBody`, `importBalancesTitle`, `importBalancesBody`, `permissionsTitle`, `permissionsBody`, `permissionsNote` |
| Kinds, tiles, names | `period.kind_*`, `period.kindBody_*`, `accountTypes.*` (A4), `accounts.namePlaceholder.*` (A3), `seed.*` |
| Preview | `home.remaining`, `home.dayOf`, `home.noMovementNote` |
| Import in the first run | `csvImport.*`, `currencyPicker.*` |
| Setup | `setup.*` (unchanged, E14) |

- [x] **Step 2: Change these values**

In `web.auth`, in each catalog, replace the value of each key below. Keep the key and its position.

`recoverLink`:

| it | en | de | es | fr | pt | sv |
| --- | --- | --- | --- | --- | --- | --- |
| Ho perso la passkey | I lost my passkey | Ich habe meinen Passkey verloren | He perdido la passkey | J’ai perdu ma passkey | Perdi a passkey | Jag har tappat bort min passkey |

`recoverTitle`:

| it | en | de | es | fr | pt | sv |
| --- | --- | --- | --- | --- | --- | --- |
| Recupera l’accesso | Recover access | Zugang wiederherstellen | Recupera el acceso | Récupérer l’accès | Recuperar o acesso | Återfå åtkomsten |

`recoverBody`:

| Locale | Value |
| --- | --- |
| it | Scrivi la tua email: se è verificata, ti mandiamo un link per creare una nuova passkey su questo dispositivo. |
| en | Enter your email: if it is verified, we send you a link to create a new passkey on this device. |
| de | Gib deine E-Mail-Adresse ein: Ist sie bestätigt, schicken wir dir einen Link, um auf diesem Gerät einen neuen Passkey zu erstellen. |
| es | Escribe tu correo: si está verificado, te enviamos un enlace para crear una nueva passkey en este dispositivo. |
| fr | Saisissez votre e-mail : s’il est vérifié, nous vous envoyons un lien pour créer une nouvelle passkey sur cet appareil. |
| pt | Escreve o teu e-mail: se estiver verificado, enviamos-te um link para criares uma nova passkey neste dispositivo. |
| sv | Skriv in din e-postadress: om den är verifierad skickar vi en länk så att du kan skapa en ny passkey på den här enheten. |

In `it.ts` only: `recoverSubmit: 'Invia il link'` and `backToSignIn: 'Torna ad Accedi'`. The other six catalogs
already say «send the link» and «back to sign in»: do not change them.

- [x] **Step 3: Add the new keys to `web.auth`**

In each catalog, at the end of the `web.auth` object (after `emailChangeDoneBody`), add the block of that catalog.

`it.ts`:

```ts
      passkeyWaitingTitle: 'Conferma con impronta, volto o PIN…',
      passkeyWaitingBody: 'La finestra del browser è aperta.',
      noAccount: 'Non hai un account?',
      registerLink: 'Registrati',
      artBody: 'Le tue spese, periodo per periodo. Sul tuo server, sui tuoi dispositivi.',
      artPasskey: 'Niente password: passkey',
      artSync: 'Telefono e web sincronizzati',
      artOwnServer: 'I dati restano sul tuo server',
      recoverSentTitle: 'Controlla la posta',
      recoverSentBody:
        'Se {{email}} ha un account con email verificata su questo server, è arrivato un link per aggiungere una nuova passkey. Vale 15 minuti.',
      invitePlaceholder: 'XXXX-XXXX-XXXX-XXXX',
      namePlaceholder: 'Sara',
```

`en.ts`:

```ts
      passkeyWaitingTitle: 'Confirm with your fingerprint, face or PIN…',
      passkeyWaitingBody: 'The browser window is open.',
      noAccount: 'Don’t have an account?',
      registerLink: 'Register',
      artBody: 'Your spending, period by period. On your server, on your devices.',
      artPasskey: 'No passwords: passkeys',
      artSync: 'Phone and web in sync',
      artOwnServer: 'Your data stays on your server',
      recoverSentTitle: 'Check your email',
      recoverSentBody:
        'If {{email}} has an account with a verified email on this server, we have sent a link to add a new passkey. It lasts 15 minutes.',
      invitePlaceholder: 'XXXX-XXXX-XXXX-XXXX',
      namePlaceholder: 'Sara',
```

`de.ts`:

```ts
      passkeyWaitingTitle: 'Mit Fingerabdruck, Gesicht oder PIN bestätigen…',
      passkeyWaitingBody: 'Das Browserfenster ist offen.',
      noAccount: 'Noch kein Konto?',
      registerLink: 'Registrieren',
      artBody: 'Deine Ausgaben, Zeitraum für Zeitraum. Auf deinem Server, auf deinen Geräten.',
      artPasskey: 'Keine Passwörter: Passkeys',
      artSync: 'Handy und Web synchron',
      artOwnServer: 'Die Daten bleiben auf deinem Server',
      recoverSentTitle: 'Schau in dein Postfach',
      recoverSentBody:
        'Wenn {{email}} auf diesem Server ein Konto mit bestätigter E-Mail hat, haben wir einen Link zum Hinzufügen eines neuen Passkeys geschickt. Er gilt 15 Minuten.',
      invitePlaceholder: 'XXXX-XXXX-XXXX-XXXX',
      namePlaceholder: 'Sara',
```

`es.ts`:

```ts
      passkeyWaitingTitle: 'Confirma con huella, cara o PIN…',
      passkeyWaitingBody: 'La ventana del navegador está abierta.',
      noAccount: '¿No tienes una cuenta?',
      registerLink: 'Regístrate',
      artBody: 'Tus gastos, periodo a periodo. En tu servidor, en tus dispositivos.',
      artPasskey: 'Sin contraseñas: passkeys',
      artSync: 'Móvil y web sincronizados',
      artOwnServer: 'Los datos se quedan en tu servidor',
      recoverSentTitle: 'Revisa tu correo',
      recoverSentBody:
        'Si {{email}} tiene una cuenta con el correo verificado en este servidor, hemos enviado un enlace para añadir una nueva passkey. Vale 15 minutos.',
      invitePlaceholder: 'XXXX-XXXX-XXXX-XXXX',
      namePlaceholder: 'Sara',
```

`fr.ts`:

```ts
      passkeyWaitingTitle: 'Confirme avec ton empreinte, ton visage ou ton code…',
      passkeyWaitingBody: 'La fenêtre du navigateur est ouverte.',
      noAccount: 'Tu n’as pas de compte ?',
      registerLink: 'S’inscrire',
      artBody: 'Tes dépenses, période par période. Sur ton serveur, sur tes appareils.',
      artPasskey: 'Pas de mot de passe : des passkeys',
      artSync: 'Téléphone et web synchronisés',
      artOwnServer: 'Les données restent sur ton serveur',
      recoverSentTitle: 'Consultez vos e-mails',
      recoverSentBody:
        'Si {{email}} a un compte avec un e-mail vérifié sur ce serveur, nous avons envoyé un lien pour ajouter une nouvelle passkey. Il est valable 15 minutes.',
      invitePlaceholder: 'XXXX-XXXX-XXXX-XXXX',
      namePlaceholder: 'Sara',
```

`pt.ts`:

```ts
      passkeyWaitingTitle: 'Confirma com impressão digital, rosto ou PIN…',
      passkeyWaitingBody: 'A janela do navegador está aberta.',
      noAccount: 'Não tens conta?',
      registerLink: 'Regista-te',
      artBody: 'Os teus gastos, período a período. No teu servidor, nos teus dispositivos.',
      artPasskey: 'Sem palavras-passe: passkeys',
      artSync: 'Telemóvel e web sincronizados',
      artOwnServer: 'Os dados ficam no teu servidor',
      recoverSentTitle: 'Vê o teu e-mail',
      recoverSentBody:
        'Se {{email}} tiver uma conta com e-mail verificado neste servidor, enviámos um link para adicionares uma nova passkey. Vale 15 minutos.',
      invitePlaceholder: 'XXXX-XXXX-XXXX-XXXX',
      namePlaceholder: 'Sara',
```

`sv.ts`:

```ts
      passkeyWaitingTitle: 'Bekräfta med fingeravtryck, ansikte eller PIN-kod…',
      passkeyWaitingBody: 'Webbläsarfönstret är öppet.',
      noAccount: 'Har du inget konto?',
      registerLink: 'Registrera dig',
      artBody: 'Dina utgifter, period för period. På din server, på dina enheter.',
      artPasskey: 'Inga lösenord: passkeys',
      artSync: 'Telefon och webb i synk',
      artOwnServer: 'Datan stannar på din server',
      recoverSentTitle: 'Kolla din e-post',
      recoverSentBody:
        'Om {{email}} har ett konto med verifierad e-post på den här servern har vi skickat en länk för att lägga till en ny passkey. Den gäller i 15 minuter.',
      invitePlaceholder: 'XXXX-XXXX-XXXX-XXXX',
      namePlaceholder: 'Sara',
```

- [x] **Step 4: Add the new keys to `onboarding`**

In each catalog, at the end of the `onboarding` object (after `permissionsNote`), add the block of that catalog.

`it.ts`:

```ts
    currencyLine: 'Valuta: {{name}} · {{code}}',
    doneTitle: 'Tutto pronto',
    doneBody_one:
      '{{account}} con {{amount}}, periodo dal {{start}} al {{end}}, {{count}} categoria. In Home trovi i prossimi passi: aggiungi la prima spesa, imposta un budget.',
    doneBody_other:
      '{{account}} con {{amount}}, periodo dal {{start}} al {{end}}, {{count}} categorie. In Home trovi i prossimi passi: aggiungi la prima spesa, imposta un budget.',
    doneImportBody_one:
      '{{count}} transazione importata, periodo dal {{start}} al {{end}}. In Home trovi i prossimi passi.',
    doneImportBody_other:
      '{{count}} transazioni importate, periodo dal {{start}} al {{end}}. In Home trovi i prossimi passi.',
    goHome: 'Vai alla Home',
    previewTitle: 'Anteprima della tua Home',
    previewHint: 'Cambia le risposte a sinistra: la Home si aggiorna.',
    previewMore: '+{{count}}',
    restoreOnPhone: 'Il ripristino di un backup si fa dall’app sul telefono.',
```

`en.ts`:

```ts
    currencyLine: 'Currency: {{name}} · {{code}}',
    doneTitle: 'All set',
    doneBody_one:
      '{{account}} with {{amount}}, period from {{start}} to {{end}}, {{count}} category. On Home you find the next steps: add your first expense, set a budget.',
    doneBody_other:
      '{{account}} with {{amount}}, period from {{start}} to {{end}}, {{count}} categories. On Home you find the next steps: add your first expense, set a budget.',
    doneImportBody_one:
      '{{count}} transaction imported, period from {{start}} to {{end}}. On Home you find the next steps.',
    doneImportBody_other:
      '{{count}} transactions imported, period from {{start}} to {{end}}. On Home you find the next steps.',
    goHome: 'Go to Home',
    previewTitle: 'Preview of your Home',
    previewHint: 'Change the answers on the left: Home updates.',
    previewMore: '+{{count}}',
    restoreOnPhone: 'You restore a backup from the phone app.',
```

`de.ts`:

```ts
    currencyLine: 'Währung: {{name}} · {{code}}',
    doneTitle: 'Alles bereit',
    doneBody_one:
      '{{account}} mit {{amount}}, Zeitraum vom {{start}} bis {{end}}, {{count}} Kategorie. Auf Start findest du die nächsten Schritte: erste Ausgabe erfassen, ein Budget festlegen.',
    doneBody_other:
      '{{account}} mit {{amount}}, Zeitraum vom {{start}} bis {{end}}, {{count}} Kategorien. Auf Start findest du die nächsten Schritte: erste Ausgabe erfassen, ein Budget festlegen.',
    doneImportBody_one:
      '{{count}} Buchung importiert, Zeitraum vom {{start}} bis {{end}}. Auf Start findest du die nächsten Schritte.',
    doneImportBody_other:
      '{{count}} Buchungen importiert, Zeitraum vom {{start}} bis {{end}}. Auf Start findest du die nächsten Schritte.',
    goHome: 'Zum Start',
    previewTitle: 'Vorschau deiner Startseite',
    previewHint: 'Ändere die Antworten links: Start passt sich an.',
    previewMore: '+{{count}}',
    restoreOnPhone: 'Ein Backup stellst du in der Handy-App wieder her.',
```

`es.ts`:

```ts
    currencyLine: 'Moneda: {{name}} · {{code}}',
    doneTitle: 'Todo listo',
    doneBody_one:
      '{{account}} con {{amount}}, periodo del {{start}} al {{end}}, {{count}} categoría. En Inicio tienes los próximos pasos: añade tu primer gasto, fija un presupuesto.',
    doneBody_other:
      '{{account}} con {{amount}}, periodo del {{start}} al {{end}}, {{count}} categorías. En Inicio tienes los próximos pasos: añade tu primer gasto, fija un presupuesto.',
    doneImportBody_one:
      '{{count}} movimiento importado, periodo del {{start}} al {{end}}. En Inicio tienes los próximos pasos.',
    doneImportBody_other:
      '{{count}} movimientos importados, periodo del {{start}} al {{end}}. En Inicio tienes los próximos pasos.',
    goHome: 'Ir a Inicio',
    previewTitle: 'Vista previa de tu Inicio',
    previewHint: 'Cambia las respuestas a la izquierda: Inicio se actualiza.',
    previewMore: '+{{count}}',
    restoreOnPhone: 'Un respaldo se restaura desde la app del móvil.',
```

`fr.ts`:

```ts
    currencyLine: 'Devise : {{name}} · {{code}}',
    doneTitle: 'Tout est prêt',
    doneBody_one:
      '{{account}} avec {{amount}}, période du {{start}} au {{end}}, {{count}} catégorie. Dans Accueil, tu trouves les prochaines étapes : ajoute ta première dépense, fixe un budget.',
    doneBody_other:
      '{{account}} avec {{amount}}, période du {{start}} au {{end}}, {{count}} catégories. Dans Accueil, tu trouves les prochaines étapes : ajoute ta première dépense, fixe un budget.',
    doneImportBody_one:
      '{{count}} opération importée, période du {{start}} au {{end}}. Dans Accueil, tu trouves les prochaines étapes.',
    doneImportBody_other:
      '{{count}} opérations importées, période du {{start}} au {{end}}. Dans Accueil, tu trouves les prochaines étapes.',
    goHome: 'Aller à l’accueil',
    previewTitle: 'Aperçu de ton accueil',
    previewHint: 'Change les réponses à gauche : l’accueil se met à jour.',
    previewMore: '+{{count}}',
    restoreOnPhone: 'La restauration d’une sauvegarde se fait depuis l’app sur le téléphone.',
```

`pt.ts`:

```ts
    currencyLine: 'Moeda: {{name}} · {{code}}',
    doneTitle: 'Tudo pronto',
    doneBody_one:
      '{{account}} com {{amount}}, período de {{start}} a {{end}}, {{count}} categoria. No Início tens os próximos passos: adiciona a primeira despesa, define um orçamento.',
    doneBody_other:
      '{{account}} com {{amount}}, período de {{start}} a {{end}}, {{count}} categorias. No Início tens os próximos passos: adiciona a primeira despesa, define um orçamento.',
    doneImportBody_one:
      '{{count}} movimento importado, período de {{start}} a {{end}}. No Início tens os próximos passos.',
    doneImportBody_other:
      '{{count}} movimentos importados, período de {{start}} a {{end}}. No Início tens os próximos passos.',
    goHome: 'Ir para o Início',
    previewTitle: 'Pré-visualização do teu Início',
    previewHint: 'Muda as respostas à esquerda: o Início atualiza-se.',
    previewMore: '+{{count}}',
    restoreOnPhone: 'A cópia de segurança restaura-se na app do telemóvel.',
```

`sv.ts`:

```ts
    currencyLine: 'Valuta: {{name}} · {{code}}',
    doneTitle: 'Allt klart',
    doneBody_one:
      '{{account}} med {{amount}}, period från {{start}} till {{end}}, {{count}} kategori. På Hem hittar du nästa steg: lägg till din första utgift, sätt en budget.',
    doneBody_other:
      '{{account}} med {{amount}}, period från {{start}} till {{end}}, {{count}} kategorier. På Hem hittar du nästa steg: lägg till din första utgift, sätt en budget.',
    doneImportBody_one:
      '{{count}} transaktion importerad, period från {{start}} till {{end}}. På Hem hittar du nästa steg.',
    doneImportBody_other:
      '{{count}} transaktioner importerade, period från {{start}} till {{end}}. På Hem hittar du nästa steg.',
    goHome: 'Gå till Hem',
    previewTitle: 'Förhandsvisning av ditt Hem',
    previewHint: 'Ändra svaren till vänster: Hem uppdateras.',
    previewMore: '+{{count}}',
    restoreOnPhone: 'En säkerhetskopia återställer du i telefonappen.',
```

That is 12 keys in `web.auth` and 9 keys in `onboarding` (each `_one` / `_other` pair counts as one key): 21 new
keys, 23 leaves in each catalog.

Before you add a key, search `it.ts` for its Italian text. If another key has the same text and the same meaning,
reuse it, do not add the new key, and write the pair in «Reused keys» at the end of this file. Then stop and report:
«Interfaces» names the key for the other plans.

- [x] **Step 5: Format, test and commit**

Run: `rtk proxy pnpm exec biome format --write packages/i18n/src/locales`
Expected: `Formatted N files` with no error.

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS (the parity test: key structure and `{{…}}` variables of each locale against `it`).

Run: `rtk proxy pnpm --filter @saldo/i18n typecheck`
Expected: no `error TS`.

```bash
git commit -m "feat(i18n): strings of the redesign v2 access pages" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/i18n/src/locales
```

---

### Task 2: Cycle day choices and the colour of the first account

**Files:**
- Modify: `packages/core/src/cycle.ts:27-36`
- Modify: `packages/core/src/seed.ts:92-93`, `packages/core/src/seed.ts:161-162`

No test: a constant and an optional field with a default (AGENTS.md «Tests»).

- [x] **Step 1: Add the day choices**

In `packages/core/src/cycle.ts`, under `shownCycleStartDay` (it ends at line 36), add:

```ts

/**
 * The days that a cycle-day grid offers (redesign 3.7, E9): 1 to `CYCLE_START_DAY_MAX`. The web and the phone
 * draw their grids from this list, so neither app writes 28.
 */
export const CYCLE_START_DAY_CHOICES: readonly number[] = Array.from(
  { length: CYCLE_START_DAY_MAX },
  (_, index) => index + 1,
);
```

- [x] **Step 2: Let the first account take a colour**

In `packages/core/src/seed.ts`, in `OnboardingSeedInput`, replace line 93:

```ts
  account: { name: string; type: AccountType; openingBalance: number; icon: string } | null;
```

with:

```ts
  account: {
    name: string;
    type: AccountType;
    openingBalance: number;
    icon: string;
    /**
     * The palette index of the type (`accountTypeColorIndex` of `@saldo/ui`), as the first-run tile shows it
     * (redesign 3.7, A6). Without it the account takes colour 0, as before.
     */
    colorIndex?: number;
  } | null;
```

In `onboardingSeed`, in the `account` object (lines 161-162), replace:

```ts
            colorIndex: 0,
            icon: input.account.icon,
```

with:

```ts
            colorIndex: input.account.colorIndex ?? 0,
            icon: input.account.icon,
```

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter @saldo/core typecheck`
Expected: no `error TS`.

```bash
git commit -m "feat(core): cycle day choices and the colour of the first account" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/cycle.ts packages/core/src/seed.ts
```

---

### Task 3: First-run steps

**Files:**
- Create: `packages/core/src/firstRun.ts`
- Test: `packages/core/src/firstRun.test.ts`
- Modify: `packages/core/src/index.ts`

Today the phone numbers its steps by hand (`ONBOARDING_STEPS = 5` in `apps/mobile/src/features/onboarding/state.tsx:5`,
and a fixed `current` on each screen), and the web has three fixed steps
(`apps/web/app/onboarding/OnboardingFlow.tsx:70`). This task gives both apps one list. Plans 3.7c and 3.7d make the
apps read it. Do not change the apps here.

- [x] **Step 1: Write the failing test**

Create `packages/core/src/firstRun.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  firstRunStepAction,
  firstRunStepPosition,
  firstRunSteps,
  nextFirstRunStep,
  previousFirstRunStep,
} from './firstRun';

describe('firstRunSteps', () => {
  it('lists the fresh path of the web, with the cycle day only for the pay cycle', () => {
    expect(firstRunSteps({ platform: 'web', path: 'fresh', periodKind: 'month' })).toEqual([
      'start',
      'period',
      'account',
      'balance',
      'categories',
      'done',
    ]);
    expect(firstRunSteps({ platform: 'web', path: 'fresh', periodKind: 'cycle' })).toEqual([
      'start',
      'period',
      'cycleDay',
      'account',
      'balance',
      'categories',
      'done',
    ]);
  });

  it('puts the permissions before done on the phone', () => {
    expect(firstRunSteps({ platform: 'phone', path: 'fresh', periodKind: 'week' })).toEqual([
      'start',
      'period',
      'account',
      'balance',
      'categories',
      'permissions',
      'done',
    ]);
  });

  it('replaces account, balance and categories with the import steps on the import path', () => {
    expect(firstRunSteps({ platform: 'phone', path: 'import', periodKind: 'cycle' })).toEqual([
      'start',
      'period',
      'cycleDay',
      'importCurrency',
      'importFile',
      'importBalances',
      'permissions',
      'done',
    ]);
    expect(firstRunSteps({ platform: 'web', path: 'import', periodKind: 'year' })).toEqual([
      'start',
      'period',
      'importCurrency',
      'importFile',
      'importBalances',
      'done',
    ]);
  });
});

describe('firstRunStepPosition', () => {
  const steps = firstRunSteps({ platform: 'web', path: 'fresh', periodKind: 'cycle' });

  it('counts every step but done, the chooser included', () => {
    expect(firstRunStepPosition(steps, 'start')).toEqual({ current: 1, total: 6 });
    expect(firstRunStepPosition(steps, 'cycleDay')).toEqual({ current: 3, total: 6 });
    expect(firstRunStepPosition(steps, 'categories')).toEqual({ current: 6, total: 6 });
  });

  it('gives no position to done or to a step that the path does not have', () => {
    expect(firstRunStepPosition(steps, 'done')).toBeNull();
    expect(firstRunStepPosition(steps, 'permissions')).toBeNull();
  });
});

describe('firstRunStepAction', () => {
  it('finishes on the step before done and goes home on done', () => {
    const web = firstRunSteps({ platform: 'web', path: 'fresh', periodKind: 'month' });
    expect(firstRunStepAction(web, 'balance')).toBe('next');
    expect(firstRunStepAction(web, 'categories')).toBe('finish');
    expect(firstRunStepAction(web, 'done')).toBe('home');

    const phone = firstRunSteps({ platform: 'phone', path: 'fresh', periodKind: 'month' });
    expect(firstRunStepAction(phone, 'categories')).toBe('next');
    expect(firstRunStepAction(phone, 'permissions')).toBe('finish');

    const webImport = firstRunSteps({ platform: 'web', path: 'import', periodKind: 'month' });
    expect(firstRunStepAction(webImport, 'importBalances')).toBe('finish');
  });
});

describe('nextFirstRunStep and previousFirstRunStep', () => {
  const steps = firstRunSteps({ platform: 'phone', path: 'fresh', periodKind: 'cycle' });

  it('walk the list', () => {
    expect(nextFirstRunStep(steps, 'period')).toBe('cycleDay');
    expect(nextFirstRunStep(steps, 'permissions')).toBe('done');
    expect(previousFirstRunStep(steps, 'account')).toBe('cycleDay');
  });

  it('have no step before the chooser, none before done and none after done', () => {
    expect(previousFirstRunStep(steps, 'start')).toBeNull();
    expect(previousFirstRunStep(steps, 'done')).toBeNull();
    expect(nextFirstRunStep(steps, 'done')).toBeNull();
  });

  it('answer null for a step that the path does not have', () => {
    expect(nextFirstRunStep(steps, 'importFile')).toBeNull();
    expect(previousFirstRunStep(steps, 'importFile')).toBeNull();
  });
});
```

- [x] **Step 2: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/firstRun.test.ts`
Expected: FAIL. Vitest cannot load `./firstRun` («Error: Cannot find module './firstRun'»).

- [x] **Step 3: Write the implementation**

Create `packages/core/src/firstRun.ts`:

```ts
import type { PeriodKind } from './period';

/**
 * One screen of the first run (redesign 3.7, E7). The phone's own screens before the chooser (welcome, server) are
 * not steps: they decide where the data lives, not what it is.
 */
export type FirstRunStep =
  | 'start'
  | 'period'
  | 'cycleDay'
  | 'account'
  | 'balance'
  | 'categories'
  | 'importCurrency'
  | 'importFile'
  | 'importBalances'
  | 'permissions'
  | 'done';

export type FirstRunPlatform = 'web' | 'phone';

/** «Da zero» or «Importa un export». «Ripristina un backup» leaves the first run, so it has no path. */
export type FirstRunPath = 'fresh' | 'import';

export interface FirstRunStepsInput {
  platform: FirstRunPlatform;
  path: FirstRunPath;
  periodKind: PeriodKind;
}

/** «Passo {{current}} di {{total}}» of the dots. */
export interface StepPosition {
  current: number;
  total: number;
}

/** What the big button of a step does. */
export type FirstRunAction = 'next' | 'finish' | 'home';

/**
 * The steps of the first run, in order (redesign 3.7, E7). The cycle day is a step of its own, only for the pay
 * cycle. The import path has the currency, the file (its own wizard: File, Colonne, Anteprima) and the balances in
 * place of the account, the balance and the categories. Only the phone asks for permissions.
 */
export function firstRunSteps({ platform, path, periodKind }: FirstRunStepsInput): FirstRunStep[] {
  const steps: FirstRunStep[] = ['start', 'period'];
  if (periodKind === 'cycle') steps.push('cycleDay');
  if (path === 'fresh') steps.push('account', 'balance', 'categories');
  else steps.push('importCurrency', 'importFile', 'importBalances');
  if (platform === 'phone') steps.push('permissions');
  steps.push('done');
  return steps;
}

/**
 * The dot of a step (A1): the chooser is dot 1, «Tutto pronto» has none. Null also for a step that the path does
 * not have.
 */
export function firstRunStepPosition(
  steps: readonly FirstRunStep[],
  step: FirstRunStep,
): StepPosition | null {
  if (step === 'done') return null;
  const index = steps.indexOf(step);
  if (index < 0) return null;
  return { current: index + 1, total: steps.filter((entry) => entry !== 'done').length };
}

/**
 * A2: the step before «Tutto pronto» writes, and its button reads «Inizia». «Tutto pronto» goes to Home. Every
 * other step goes on.
 */
export function firstRunStepAction(
  steps: readonly FirstRunStep[],
  step: FirstRunStep,
): FirstRunAction {
  if (step === 'done') return 'home';
  const index = steps.indexOf(step);
  return index >= 0 && steps[index + 1] === 'done' ? 'finish' : 'next';
}

export function nextFirstRunStep(
  steps: readonly FirstRunStep[],
  step: FirstRunStep,
): FirstRunStep | null {
  const index = steps.indexOf(step);
  return index < 0 ? null : (steps[index + 1] ?? null);
}

/**
 * «Indietro». The chooser has no step before it (the phone's way back to the welcome is the app's own), and
 * «Tutto pronto» has none: the write is done (A2).
 */
export function previousFirstRunStep(
  steps: readonly FirstRunStep[],
  step: FirstRunStep,
): FirstRunStep | null {
  if (step === 'done') return null;
  const index = steps.indexOf(step);
  return index <= 0 ? null : (steps[index - 1] ?? null);
}
```

- [x] **Step 4: Export it**

In `packages/core/src/index.ts`, before `export * from './firstSteps';` (Biome sorts `firstRun` first), add:

```ts
export * from './firstRun';
```

- [x] **Step 5: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/firstRun.test.ts`
Expected: PASS, `Tests  9 passed`.

- [x] **Step 6: Commit**

```bash
git add -- packages/core/src/firstRun.ts packages/core/src/firstRun.test.ts
git commit -m "feat(core): the steps of the first run" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/firstRun.ts packages/core/src/firstRun.test.ts packages/core/src/index.ts
```

---

### Task 4: First-run draft: tiles, defaults and the name that follows the type

**Files:**
- Create: `packages/core/src/firstRunDraft.ts`
- Test: `packages/core/src/firstRunDraft.test.ts`
- Modify: `packages/core/src/index.ts`

Today the defaults are written twice: `apps/mobile/src/features/onboarding/state.tsx:34-46` and
`apps/web/app/onboarding/page.tsx` with `OnboardingFlow.tsx`. The empty name falls back to `seed.firstAccount` in
`apps/web/src/server/write/onboarding.ts:94` and `apps/mobile/src/features/onboarding/finish.ts:61`. Plans 3.7c and
3.7d replace them with this module.

- [x] **Step 1: Write the failing test**

Create `packages/core/src/firstRunDraft.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { AccountType } from './entities';
import { accountNameForType, firstRunAccountName } from './firstRunDraft';

/** `accounts.namePlaceholder.<type>` of `it.ts` (A3). */
const NAMES: Record<AccountType, string> = {
  checking: 'Conto principale',
  debit_card: 'Bancomat',
  credit_card: 'Carta di credito',
  cash: 'Contanti',
  savings: 'Conto deposito',
  investment: 'Fondo pensione',
  pocket: 'Obiettivo',
};
const defaultName = (type: AccountType): string => NAMES[type];

describe('accountNameForType', () => {
  it('follows the type while the name is the default of the old type', () => {
    expect(
      accountNameForType({ name: 'Conto principale', from: 'checking', to: 'cash', defaultName }),
    ).toBe('Contanti');
    expect(
      accountNameForType({ name: 'Contanti', from: 'cash', to: 'debit_card', defaultName }),
    ).toBe('Bancomat');
  });

  it('follows the type when the field is empty or holds only spaces', () => {
    expect(accountNameForType({ name: '', from: 'checking', to: 'savings', defaultName })).toBe(
      'Conto deposito',
    );
    expect(accountNameForType({ name: '   ', from: 'cash', to: 'checking', defaultName })).toBe(
      'Conto principale',
    );
  });

  it('follows the type when the name is the old default with spaces at the ends', () => {
    expect(
      accountNameForType({ name: ' Conto principale ', from: 'checking', to: 'cash', defaultName }),
    ).toBe('Contanti');
  });

  it('keeps a name that the user typed, exactly as typed', () => {
    expect(accountNameForType({ name: 'Fineco ', from: 'checking', to: 'cash', defaultName })).toBe(
      'Fineco ',
    );
  });
});

describe('firstRunAccountName', () => {
  it('trims the typed name', () => {
    expect(firstRunAccountName('  Fineco ', 'checking', defaultName)).toBe('Fineco');
  });

  it('gives the default of the type to an empty name', () => {
    expect(firstRunAccountName(' ', 'debit_card', defaultName)).toBe('Bancomat');
  });
});
```

- [x] **Step 2: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/firstRunDraft.test.ts`
Expected: FAIL. Vitest cannot load `./firstRunDraft` («Error: Cannot find module './firstRunDraft'»).

- [x] **Step 3: Write the implementation**

Create `packages/core/src/firstRunDraft.ts`:

```ts
import type { AccountType } from './entities';
import type { CurrencyCode } from './money';
import type { PeriodKind } from './period';
import { PICKABLE_SEED_CATEGORIES } from './seed';

/**
 * The four type tiles of «Il tuo primo conto» (redesign 3.7, E10), in the order of the mockup. A credit card needs
 * its close and charge days and a payment account (redesign 3.5), and an investment is not spendable: both come
 * later, from «Nuovo conto». The server's schema of the first run takes only these four.
 */
export const FIRST_RUN_ACCOUNT_TYPES = [
  'checking',
  'debit_card',
  'cash',
  'savings',
] as const satisfies readonly AccountType[];

export type FirstRunAccountType = (typeof FIRST_RUN_ACCOUNT_TYPES)[number];

export interface FirstRunDefaults {
  periodKind: PeriodKind;
  /** Read only when the user picks the pay cycle. Inside `CYCLE_START_DAY_CHOICES`. */
  cycleStartDay: number;
  currency: CurrencyCode;
  accountType: FirstRunAccountType;
  /** Every tile of §4.2 (E11). */
  selectedCategoryKeys: readonly string[];
}

/**
 * What a first run starts with, on both apps: the calendar month (§5.2, E8), day 27 for a pay cycle, euro, a
 * checking account and the 12 categories of §4.2, all selected (E11). The account name is not here: it is the
 * translated default of the type (`accountNameForType`).
 */
export const FIRST_RUN_DEFAULTS: FirstRunDefaults = {
  periodKind: 'month',
  cycleStartDay: 27,
  currency: 'EUR',
  accountType: 'checking',
  selectedCategoryKeys: PICKABLE_SEED_CATEGORIES.map((category) => category.nameKey),
};

/** The default name of a type. Each app resolves `accounts.namePlaceholder.<type>` (A3). */
export type DefaultAccountName = (type: AccountType) => string;

/**
 * The name field after a tap on a type tile (E10): it follows the type until the user types a name. A field that
 * is empty, or that still holds the default of the old type, takes the default of the new one. A typed name stays
 * exactly as typed.
 */
export function accountNameForType(input: {
  name: string;
  from: AccountType;
  to: AccountType;
  defaultName: DefaultAccountName;
}): string {
  const typed = input.name.trim();
  if (typed.length === 0 || typed === input.defaultName(input.from).trim()) {
    return input.defaultName(input.to);
  }
  return input.name;
}

/** The name that the write stores: the typed name trimmed, or the default of the type when it is empty (A3). */
export function firstRunAccountName(
  name: string,
  type: AccountType,
  defaultName: DefaultAccountName,
): string {
  const typed = name.trim();
  return typed.length > 0 ? typed : defaultName(type);
}
```

- [x] **Step 4: Export it**

In `packages/core/src/index.ts`, after `export * from './firstRun';`, add:

```ts
export * from './firstRunDraft';
```

- [x] **Step 5: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/firstRunDraft.test.ts`
Expected: PASS, `Tests  6 passed`.

- [x] **Step 6: Commit**

```bash
git add -- packages/core/src/firstRunDraft.ts packages/core/src/firstRunDraft.test.ts
git commit -m "feat(core): first-run tiles, defaults and the name that follows the type" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/firstRunDraft.ts packages/core/src/firstRunDraft.test.ts packages/core/src/index.ts
```

---

### Task 5: The preview and «Tutto pronto»

**Files:**
- Create: `packages/core/src/views/firstRunSummary.ts`
- Test: `packages/core/src/views/firstRunSummary.test.ts`
- Modify: `packages/core/src/index.ts`

The web preview (`preview()` in `accesso.js`) and «Tutto pronto» of both apps read one view. The figure of the
preview is not in it: Home shows a faint 0 on the first day (A5), so the preview draws `home.remaining` over a 0.
For the import path, «Tutto pronto» reads `currentPeriod` (`period.ts`) and the length of the plan's
`transactions`: no new rule.

- [x] **Step 1: Write the failing test**

Create `packages/core/src/views/firstRunSummary.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { AccountType } from '../entities';
import { PICKABLE_SEED_CATEGORIES } from '../seed';
import { type FirstRunSummaryInput, firstRunSummary } from './firstRunSummary';

const NAMES: Record<AccountType, string> = {
  checking: 'Conto principale',
  debit_card: 'Bancomat',
  credit_card: 'Carta di credito',
  cash: 'Contanti',
  savings: 'Conto deposito',
  investment: 'Fondo pensione',
  pocket: 'Obiettivo',
};

const BASE: FirstRunSummaryInput = {
  periodKind: 'month',
  cycleStartDay: 27,
  today: '2026-11-19',
  accountName: '',
  accountType: 'checking',
  openingBalance: 123_450,
  selectedCategoryKeys: ['salary', 'groceries', 'home'],
  defaultName: (type) => NAMES[type],
};

describe('firstRunSummary', () => {
  it('shows the current month, the account and the selected categories in seed order', () => {
    expect(firstRunSummary(BASE)).toEqual({
      range: { start: '2026-11-01', end: '2026-11-30' },
      elapsed: 19,
      length: 30,
      account: { name: 'Conto principale', type: 'checking', balance: 123_450 },
      categories: [
        { key: 'groceries', icon: 'cart', colorIndex: 0 },
        { key: 'home', icon: 'house', colorIndex: 1 },
        { key: 'salary', icon: 'landmark', colorIndex: 5 },
      ],
      moreCategories: 0,
      categoryCount: 3,
    });
  });

  it('counts the pay cycle from its start day', () => {
    const summary = firstRunSummary({ ...BASE, periodKind: 'cycle', cycleStartDay: 27 });
    expect(summary.range).toEqual({ start: '2026-10-27', end: '2026-11-26' });
    expect(summary.elapsed).toBe(24);
    expect(summary.length).toBe(31);
  });

  it('keeps a typed name, trimmed, and a negative balance', () => {
    const summary = firstRunSummary({
      ...BASE,
      accountName: ' Fineco ',
      accountType: 'debit_card',
      openingBalance: -2_000,
    });
    expect(summary.account).toEqual({ name: 'Fineco', type: 'debit_card', balance: -2_000 });
  });

  it('shows at most eight icons and counts the rest', () => {
    const summary = firstRunSummary({
      ...BASE,
      selectedCategoryKeys: PICKABLE_SEED_CATEGORIES.map((category) => category.nameKey),
    });
    expect(summary.categories.map((category) => category.key)).toEqual([
      'groceries',
      'home',
      'transport',
      'utilities',
      'restaurants',
      'health',
      'sport',
      'shopping',
    ]);
    expect(summary.moreCategories).toBe(4);
    expect(summary.categoryCount).toBe(12);
  });

  it('counts only the tiles of the grid: a hidden seed row or an unknown key is not a choice', () => {
    const summary = firstRunSummary({
      ...BASE,
      selectedCategoryKeys: ['groceries', 'refunds', 'nope'],
    });
    expect(summary.categoryCount).toBe(1);
  });
});
```

- [x] **Step 2: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/views/firstRunSummary.test.ts`
Expected: FAIL. Vitest cannot load `./firstRunSummary` («Error: Cannot find module './firstRunSummary'»).

- [x] **Step 3: Write the implementation**

Create `packages/core/src/views/firstRunSummary.ts`:

```ts
import type { DateRange } from '../cycle';
import type { LocalDate } from '../dates';
import type { AccountType } from '../entities';
import { type DefaultAccountName, firstRunAccountName } from '../firstRunDraft';
import type { MinorUnits } from '../money';
import { currentPeriod, type PeriodKind } from '../period';
import { PICKABLE_SEED_CATEGORIES } from '../seed';

/** How many category icons the preview shows before «+N» (`preview()` in the mockup). */
export const FIRST_RUN_PREVIEW_ICONS = 8;

export interface FirstRunCategoryIcon {
  key: string;
  /** An `IconName` of `@saldo/ui`; each app checks it, as for `SEED_CATEGORIES`. */
  icon: string;
  colorIndex: number;
}

export interface FirstRunSummaryInput {
  periodKind: PeriodKind;
  cycleStartDay: number;
  today: LocalDate;
  /** The name field as it is: empty means the default of the type. */
  accountName: string;
  accountType: AccountType;
  /** The balance step's amount in minor units (`amountBufferToMinor`). */
  openingBalance: MinorUnits;
  selectedCategoryKeys: readonly string[];
  defaultName: DefaultAccountName;
}

export interface FirstRunSummary {
  /** The period that the answers give, today. */
  range: DateRange;
  /** «giorno {{elapsed}} di {{length}}» (`home.dayOf`, A5). */
  elapsed: number;
  length: number;
  /** The account row of the preview, and «{{account}} con {{amount}}» of «Tutto pronto». */
  account: { name: string; type: AccountType; balance: MinorUnits };
  /** The selected tiles in seed order, at most `FIRST_RUN_PREVIEW_ICONS`. */
  categories: FirstRunCategoryIcon[];
  /** «+N» after the icons: 0 when every selected tile has an icon. */
  moreCategories: number;
  /** «{{count}} categorie» of «Tutto pronto». */
  categoryCount: number;
}

/**
 * What the web preview and «Tutto pronto» show (redesign 3.7, E6, A5). Only the 12 tiles of §4.2 count as a
 * choice: the hidden seed rows are always created and are not counted.
 */
export function firstRunSummary(input: FirstRunSummaryInput): FirstRunSummary {
  const period = currentPeriod(
    { kind: input.periodKind, startDay: input.cycleStartDay },
    input.today,
  );
  const selected = new Set(input.selectedCategoryKeys);
  const picked = PICKABLE_SEED_CATEGORIES.filter((category) => selected.has(category.nameKey)).map(
    (category) => ({ key: category.nameKey, icon: category.icon, colorIndex: category.colorIndex }),
  );
  return {
    range: period.range,
    elapsed: period.elapsed,
    length: period.length,
    account: {
      name: firstRunAccountName(input.accountName, input.accountType, input.defaultName),
      type: input.accountType,
      balance: input.openingBalance,
    },
    categories: picked.slice(0, FIRST_RUN_PREVIEW_ICONS),
    moreCategories: Math.max(picked.length - FIRST_RUN_PREVIEW_ICONS, 0),
    categoryCount: picked.length,
  };
}
```

- [x] **Step 4: Export it**

In `packages/core/src/index.ts`, after `export * from './views/endLabels';`, add:

```ts
export * from './views/firstRunSummary';
```

- [x] **Step 5: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/views/firstRunSummary.test.ts`
Expected: PASS, `Tests  5 passed`.

- [x] **Step 6: Commit**

```bash
git add -- packages/core/src/views/firstRunSummary.ts packages/core/src/views/firstRunSummary.test.ts
git commit -m "feat(core): the first-run preview and summary" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/views/firstRunSummary.ts packages/core/src/views/firstRunSummary.test.ts packages/core/src/index.ts
```

---

### Task 6: Register steps in core, invite first

**Files:**
- Create: `packages/core/src/registerSteps.ts`
- Test: `packages/core/src/registerSteps.test.ts`
- Modify: `packages/core/src/index.ts`

The web has the rule in `apps/web/src/features/auth/registerSteps.ts:1-45`, in the old order (identity → invite →
passkey). `RegisterFlow.tsx:11-14` and `apps/web/app/auth/mobile/MobileAuth.tsx:9-12` import it. Plan 3.7b moves
both pages to the core names below and deletes the web file. Do not change the web here.

- [x] **Step 1: Write the failing test**

Create `packages/core/src/registerSteps.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  registerStepAfter,
  registerStepBefore,
  registerStepForError,
  registerStepPosition,
  registerSteps,
} from './registerSteps';

describe('registerSteps', () => {
  it('asks the invite first, then who, then the passkey (E1)', () => {
    expect(registerSteps(true)).toEqual(['invite', 'identity', 'passkey']);
  });

  it('has no invite step on a server that does not ask for one', () => {
    expect(registerSteps(false)).toEqual(['identity', 'passkey']);
  });
});

describe('register navigation', () => {
  const steps = registerSteps(true);

  it('moves forward and back', () => {
    expect(registerStepAfter(steps, 'invite')).toBe('identity');
    expect(registerStepAfter(steps, 'passkey')).toBeNull();
    expect(registerStepBefore(steps, 'identity')).toBe('invite');
    expect(registerStepBefore(steps, 'invite')).toBeNull();
  });

  it('answers null for a step that the server does not have', () => {
    expect(registerStepAfter(registerSteps(false), 'invite')).toBeNull();
    expect(registerStepBefore(registerSteps(false), 'invite')).toBeNull();
  });

  it('numbers the dots', () => {
    expect(registerStepPosition(steps, 'identity')).toEqual({ current: 2, total: 3 });
    expect(registerStepPosition(registerSteps(false), 'identity')).toEqual({
      current: 1,
      total: 2,
    });
    expect(registerStepPosition(registerSteps(false), 'invite')).toBeNull();
  });
});

describe('registerStepForError', () => {
  const steps = registerSteps(true);

  it('sends each refusal to the step that caused it', () => {
    expect(registerStepForError('invalid_invite', steps)).toBe('invite');
    expect(registerStepForError('email_taken', steps)).toBe('identity');
    expect(registerStepForError('email_required', steps)).toBe('identity');
    expect(registerStepForError('display_name_required', steps)).toBe('identity');
  });

  it('sends an invite refusal to the first step when the server stopped asking for one', () => {
    expect(registerStepForError('invalid_invite', registerSteps(false))).toBe('identity');
  });

  it('keeps anything else on the passkey step, where the ceremony runs', () => {
    expect(registerStepForError(undefined, steps)).toBe('passkey');
    expect(registerStepForError('registration_closed', steps)).toBe('passkey');
    expect(registerStepForError('toString', steps)).toBe('passkey');
  });
});
```

- [x] **Step 2: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/registerSteps.test.ts`
Expected: FAIL. Vitest cannot load `./registerSteps` («Error: Cannot find module './registerSteps'»).

- [x] **Step 3: Write the implementation**

Create `packages/core/src/registerSteps.ts`:

```ts
import type { StepPosition } from './firstRun';

/** One screen of «Registrati» (§17.1.7). `identity` is «Crea il tuo account»: the name and the email. */
export type RegisterStep = 'invite' | 'identity' | 'passkey';

/**
 * The steps of «Registrati» (redesign 3.7, E1): the invite code first, only where the server asks for one, then the
 * name and the email, then the passkey. The server still checks the invite before the email, so «email già usata»
 * shows only behind a usable code.
 */
export function registerSteps(requiresInvite: boolean): RegisterStep[] {
  return requiresInvite ? ['invite', 'identity', 'passkey'] : ['identity', 'passkey'];
}

export function registerStepAfter(
  steps: readonly RegisterStep[],
  current: RegisterStep,
): RegisterStep | null {
  const index = steps.indexOf(current);
  return index < 0 ? null : (steps[index + 1] ?? null);
}

export function registerStepBefore(
  steps: readonly RegisterStep[],
  current: RegisterStep,
): RegisterStep | null {
  const index = steps.indexOf(current);
  return index <= 0 ? null : (steps[index - 1] ?? null);
}

/** «Passo {{current}} di {{total}}» of the dots. Null for a step that the server does not have. */
export function registerStepPosition(
  steps: readonly RegisterStep[],
  step: RegisterStep,
): StepPosition | null {
  const index = steps.indexOf(step);
  return index < 0 ? null : { current: index + 1, total: steps.length };
}

/** The step that a refusal belongs to, by the code that the server sends (A9: a `Map`, so `toString` has none). */
const ERROR_OWNER: ReadonlyMap<string, RegisterStep> = new Map<string, RegisterStep>([
  ['email_taken', 'identity'],
  ['email_required', 'identity'],
  ['display_name_required', 'identity'],
  ['invalid_invite', 'invite'],
]);

/**
 * «Ogni errore sta nel passo dove nasce» (§17.1.7). An owner that the steps no longer have (the server stopped
 * asking for an invite) goes to the first step. Anything that the steps did not cause (a closed server, a cancelled
 * ceremony, a rate limit) stays where the ceremony runs: the last step.
 */
export function registerStepForError(
  code: string | undefined,
  steps: readonly RegisterStep[],
): RegisterStep {
  const owner = code === undefined ? undefined : ERROR_OWNER.get(code);
  if (owner === undefined) return steps[steps.length - 1] ?? 'passkey';
  return steps.includes(owner) ? owner : (steps[0] ?? 'identity');
}
```

- [x] **Step 4: Export it**

In `packages/core/src/index.ts`, after `export * from './recurrencePlans';`, add:

```ts
export * from './registerSteps';
```

- [x] **Step 5: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/registerSteps.test.ts`
Expected: PASS, `Tests  8 passed`.

- [x] **Step 6: Commit**

```bash
git add -- packages/core/src/registerSteps.ts packages/core/src/registerSteps.test.ts
git commit -m "feat(core): register steps with the invite first" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/registerSteps.ts packages/core/src/registerSteps.test.ts packages/core/src/index.ts
```

---

### Task 7: The safe return path

**Files:**
- Create: `packages/core/src/returnPath.ts`
- Test: `packages/core/src/returnPath.test.ts`
- Modify: `packages/core/src/index.ts`

Today `apps/web/src/server/http/sessionGate.ts:10-13` sends a signed-out browser to `/login` with no return path.
Plan 3.7b adds `?next=` there and reads it on `/login` and `/register` through `safeReturnPath`. This task is the
security guard (AGENTS.md «Tests», 3): an open redirect test for each way out of the site.

- [x] **Step 1: Write the failing test**

Create `packages/core/src/returnPath.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { RETURN_PATH_MAX_LENGTH, safeReturnPath } from './returnPath';

describe('safeReturnPath', () => {
  it.each([
    '/home',
    '/transactions?account=a1&q=caff%C3%A8',
    '/profile/passkeys#list',
    '/admin/invites',
    '/stats?period=2026-11-01',
    '/transactions?ref=https://example.com',
  ])('accepts the app path %s', (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['an empty string', ''],
    ['a path without the first slash', 'home'],
    ['an absolute URL', 'https://evil.example/home'],
    ['a scheme', 'javascript:alert(1)'],
    ['a protocol-relative URL', '//evil.example/home'],
    ['a backslash after the slash', '/\\evil.example'],
    ['a tab that a browser drops', '/\t/evil.example'],
    ['a new line', '/home\n'],
    ['a space', '/home /x'],
    ['the sign-in page', '/login'],
    ['the register page', '/register?invite=X'],
    ['the setup page', '/setup'],
    ['an API path', '/api/trpc/home.remaining'],
    ['a longer word with an app prefix', '/homework'],
    ['a dot-dot segment', '/home/../login'],
    ['a dot segment', '/home/./x'],
    ['a double slash inside the path', '/home//evil.example'],
  ])('refuses %s', (_label, raw) => {
    expect(safeReturnPath(raw)).toBeNull();
  });

  it('refuses a path longer than the limit', () => {
    expect(safeReturnPath(`/home?q=${'a'.repeat(RETURN_PATH_MAX_LENGTH)}`)).toBeNull();
  });
});
```

- [x] **Step 2: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/returnPath.test.ts`
Expected: FAIL. Vitest cannot load `./returnPath` («Error: Cannot find module './returnPath'»).

- [x] **Step 3: Write the implementation**

Create `packages/core/src/returnPath.ts`:

```ts
/**
 * The app pages that a sign-in can return to (redesign 3.7, E5, A8). The same list as the matcher of
 * `apps/web/proxy.ts`: the proxy adds `?next=` only on these paths, and a test of the web app keeps the two equal.
 */
export const RETURN_PATH_PREFIXES = [
  '/home',
  '/transactions',
  '/stats',
  '/accounts',
  '/budgets',
  '/profile',
  '/admin',
] as const;

export const RETURN_PATH_MAX_LENGTH = 512;

/**
 * A backslash, an ASCII control character or a space. Browsers read `\` as `/` and drop tabs and new lines, so
 * `/\evil.example` and `/<tab>/evil.example` leave the site.
 */
function hasUnsafeCharacter(value: string): boolean {
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 0x20 || code === 0x7f || char === '\\') return true;
  }
  return false;
}

/**
 * The `?next=` value that `/login` and `/register` may follow after a sign-in, or null (E5, A8). Only a path of
 * this site under an app page passes: no scheme, no `//`, no `.` or `..` segment. Null means «go to `/home`». The
 * query and the hash stay as they are.
 */
export function safeReturnPath(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > RETURN_PATH_MAX_LENGTH) {
    return null;
  }
  if (!raw.startsWith('/') || hasUnsafeCharacter(raw)) return null;
  const queryAt = raw.search(/[?#]/);
  const path = queryAt < 0 ? raw : raw.slice(0, queryAt);
  if (path.includes('//')) return null;
  if (path.split('/').some((segment) => segment === '.' || segment === '..')) return null;
  const underApp = RETURN_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  return underApp ? raw : null;
}
```

- [x] **Step 4: Export it**

In `packages/core/src/index.ts`, after `export * from './registerSteps';`, add:

```ts
export * from './returnPath';
```

- [x] **Step 5: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/returnPath.test.ts`
Expected: PASS, `Tests  26 passed`.

- [x] **Step 6: Commit**

```bash
git add -- packages/core/src/returnPath.ts packages/core/src/returnPath.test.ts
git commit -m "feat(core): the safe return path after a sign-in" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/returnPath.ts packages/core/src/returnPath.test.ts packages/core/src/index.ts
```

---

### Task 8: The spec

**Files:**
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`

Write the new text in STE (AGENTS.md «Writing docs»). Do not rewrite old text that this task does not change. Each
«Find» below is unique in the file. Use the Edit tool with the exact text.

- [x] **Step 1: D26 (line 83)**

Find: `only the waiting ones (`loading`, `sleep`) loop |`

Replace with:

```markdown
only the waiting ones (`loading`, `sleep`) loop. Redesign 3.7: the web sign-in page has no Rocky; its art column is the welcome. The phone welcome keeps him |
```

- [x] **Step 2: §4.2 (lines 291 and 313)**

Find: `### 4.2 Seed data (onboarding step 3)`
Replace with: `### 4.2 Seed data (the categories step of the first run)`

Find: `Onboarding step 3 shows the 12 top-level entries`
Replace with: `The categories step of the first run (§6.29) shows the 12 top-level entries`

- [x] **Step 3: §5.2 (line 370)**

Find: `onboarding step 1 reveals its day grid only when it is chosen.`
Replace with: `the first run asks for its start day on a step of its own, only when it is chosen (§6.29).`

- [x] **Step 4: §6 route tree (line 915)**

Find: `(onboarding)/               welcome, cycle-day, first-account, categories`

Replace with:

```text
(onboarding)/               welcome, server, start, period, cycle-day, account-details, balance, categories, import-currency, import-file, import-balances, permissions, done
```

- [x] **Step 5: §6.29 (end of the row, line 969)**

Find: `nothing at all if a sync delivered settings meanwhile. |`

Replace with (one line in the file, no line break inside the table cell):

```markdown
nothing at all if a sync delivered settings meanwhile. **Redesign 3.7 (`accesso.html`).** This paragraph wins over the step numbers above. Each screen asks one question, with dots on top and the big button at the bottom. `firstRunSteps` (`@saldo/core`) gives the steps of each path, and the chooser is dot 1. *Da zero*: the chooser, the period, the cycle day, the account, the balance, the categories («Continua»), the permissions («Inizia», which writes), then «Tutto pronto». The cycle day is a step and a dot of its own, only for the pay cycle; its grid is 1–28 (`CYCLE_START_DAY_CHOICES`). The account step has four type tiles: Conto, Carta di debito, Contanti, Risparmi (`FIRST_RUN_ACCOUNT_TYPES`). A credit card and an investment come later, from «Nuovo conto» (§6.22). The name follows the type until the user types one (`accountNameForType`); the defaults are the «Nome» placeholders of §6.22. The first account takes the colour of its type. The categories stay the 12 of §4.2, all selected. The import path: the chooser, the period, the cycle day (pay cycle only), the currency, the §11.3 wizard, the balances, the permissions («Inizia»), then «Tutto pronto». «Tutto pronto» sums up the answers (`firstRunSummary`): the account and its balance, the period and the number of categories. On the import path it gives the number of imported transactions and the period. «Vai alla Home» opens Home with «Per iniziare», and then the first-run intro (§6.40). The default period stays `month` (§5.2). The hidden-amounts mode covers the balance step and «Tutto pronto». |
```

- [x] **Step 6: §6.40 (end of the row, line 980)**

Find: `Each row is one accessibility element (title, summary). No Rocky (D26). |`

Replace with:

```markdown
Each row is one accessibility element (title, summary). No Rocky (D26). Redesign 3.7: it opens after «Vai alla Home» on «Tutto pronto» (§6.29). |
```

- [x] **Step 7: §9.3 step 3 (line 1219)**

Find:

```markdown
     plugin's passthrough to `resolveUser`, where the name and `REGISTRATION` are enforced.
```

Replace with:

```markdown
     plugin's passthrough to `resolveUser`, where the name and `REGISTRATION` are enforced.
   - Redesign 3.7: the page uses the frame of the web auth pages at phone width (§17.1.7). Registration asks the
     invite code first (only when the server asks for one), then the name and the email, then the passkey. The
     app has no native sign-in screen.
```

- [x] **Step 8: §17.1.1 (line 1671)**

Find: `the login page shows the version in its footer instead.`

Replace with:

```markdown
the login page shows the version in its footer instead. Redesign 3.7: the version and the host are one small line under the sign-in form.
```

- [x] **Step 9: §17.1.3 (line 1781)**

Find: `` `finishWebOnboarding` writes settings, the account and the seed in one `writeInTransaction`. ``

Replace with:

```markdown
`finishWebOnboarding` writes settings, the account and the seed in one `writeInTransaction`. Redesign 3.7: a tRPC
  mutation (`userProcedure`) calls it, and the Server Action is gone. The import path of the first run writes the
  settings, the hidden seed categories and the import in one transaction too (§6.29).
```

- [x] **Step 10: §17.1.4 (before line 1960)**

Find: `#### 17.1.5 «Today» on the server`

Replace with:

```markdown
**Redesign 3.7 (`accesso.html`, 2026-12-06):**

- **Sign in.** `/login` has no email field and no conditional UI. «Accedi con passkey» opens the browser's passkey
  prompt. The credentials stay discoverable, so the page asks for no identifier. While the prompt is open, the
  button becomes a box: «Conferma con impronta, volto o PIN…». A closed prompt shows one line under the button.
  There is no welcome toast.
- **Register.** The steps are: the invite code (only when the server asks for one), the name and the email, then
  the passkey. The server still checks the invite before the email. So «Questa email ha già un account» shows only
  behind a usable invite and the rate limit. The name and email step makes no early check of the email.
  `/register?invite=CODE` fills the code and checks it at once. A good code opens the next step. A bad code shows
  the refusal on the first step.
- **Recovery copy.** The page title is «Recupera l'accesso». The sent state has its own title, «Controlla la
  posta», and names the typed address. The link still lasts 15 minutes and goes only to a verified address. Every
  address gets the same answer; only the rate limit differs.
- **Return path.** When the proxy sends a signed-out browser from an app page to `/login`, it adds `?next=` with
  that path. `/login` and `/register` go there after the sign-in, only when `safeReturnPath` (`@saldo/core`)
  accepts it. Otherwise they go to `/home`. The check accepts only a path under an app page
  (`RETURN_PATH_PREFIXES`). It refuses a scheme, `//`, a backslash, a control character and a `.` or `..` segment.
- **Setup.** `/setup` keeps its four steps and its strings, in the new frame. The server step is a tRPC procedure
  without a session. The procedure checks «no account exists» itself and has a rate limit. When two people finish
  setup at the same time, exactly one account becomes the admin, and the other person gets a refusal.
- **Server Actions.** The auth pages, setup and the first run use no Server Action. The MCP consent page moves to
  tRPC too, with no visual change. The auth routes that set a cookie stay route handlers.

#### 17.1.5 «Today» on the server
```

- [x] **Step 11: §17.1.7 (after the «Auth pages» bullet, line 2167)**

Find: `` component's own state; `/register?invite=CODE` prefills step 2, which is what a link in an invite message opens. ``

Replace with:

```markdown
component's own state; `/register?invite=CODE` prefills step 2, which is what a link in an invite message opens.
- **Auth pages, redesign 3.7 (`accesso.html`, «Modulo e anteprima»).** This bullet wins over the one above.
  `/login`, `/recover`, `/register`, `/setup` and `/onboarding` share one frame. The form column is on the left and
  the art or preview column is on the right. The form column asks one question at a time, with dots and «Indietro».
  On sign-in and register, the right column says what Saldo offers. On the first run, it shows a preview of Home
  that changes with the answers. At 1280 and 1024 px the frame has two columns. Below 900 px it has one column: the
  art column hides, and the preview becomes a small card above the form or hides. At 390 px it is the phone frame.
  Rocky does not show (D26). `/register` asks the invite code, then the name and the email, then the passkey. «Hai
  già un account? Accedi» is under the first two steps. Each error shows inline on its step, and the focus goes to
  the message: a wrong invite code on the code step, an email already used on the name and email step, a closed
  passkey window on the passkey step. `/auth/mobile` uses the same frame at phone width and the same order. The
  other auth pages (`/email-verified`, `/email-change`, `/recover/confirm`, `/oauth/consent`) keep their column.
- **First run on the web, redesign 3.7.** The steps are those of §6.29 without the permissions (`firstRunSteps`
  with `platform: 'web'`). «Inizia» writes everything in one transaction through a tRPC mutation: on the categories
  step, or on the balances step of the import path. Then «Tutto pronto» shows, and «Vai alla Home» opens `/home`
  with «Per iniziare». A reload after the write goes to `/home`, so «Tutto pronto» does not show again. «Ripristina
  un backup» stays in the chooser; a tap shows one sentence: the restore happens in the phone app. The import path
  works before settings exist. The preview shows the period and its day, «Rimasto da spendere» as Home shows it on
  the first day (a faint zero), the account with its balance, and up to eight category icons.
```

- [x] **Step 12: Check and commit**

Run: `rtk proxy grep -ci "redesign 3.7" docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`
Expected: `9` (the file had none before this task).

```bash
git commit -m "docs(spec): amendments of redesign 3.7" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/specs/2026-09-10-saldo-poc-spec.md
```

---

### Task 9: Gates

- [x] **Step 1: Lint**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.` If Biome reports only the
order of imports or exports, or the format, run `rtk proxy pnpm exec biome check --write <the files it names>`,
run the lint again, and commit the fix with a pathspec (`style(core): …`).

- [x] **Step 2: Typecheck**

Run: `rtk proxy pnpm typecheck --force`
Expected: every task successful, no `error TS`.

- [x] **Step 3: Tests**

Run: `rtk proxy pnpm test --force`
Expected: every package passes. Write the counts of `@saldo/core`, `@saldo/i18n`, `web` and `mobile` in «Report».

- [x] **Step 4: Fill «Report» and «Reused keys», tick the boxes, commit this plan**

```bash
git commit -m "docs(plans): tick redesign 3.7a" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-7a-access-core-strings.md
```

## Report

Filled in on 2026-12-06:

- Commits (hash and subject):
  - `592e0556` feat(i18n): strings of the redesign v2 access pages
  - `15cbd2db` feat(core): cycle day choices and the colour of the first account
  - `8b66897e` feat(core): the steps of the first run
  - `f5ba09f7` feat(core): first-run tiles, defaults and the name that follows the type
  - `fe811548` feat(core): the first-run preview and summary
  - `02d80362` feat(core): register steps with the invite first
  - `38fe0593` feat(core): the safe return path after a sign-in
  - `0264a007` docs(spec): amendments of redesign 3.7
  - the commit of this report: docs(plans): tick redesign 3.7a
- Test counts (`pnpm test --force`): `@saldo/core` 639 passed (69 files), `@saldo/i18n` 43 passed, `web` 729
  passed and 3 skipped (135 files, 1 skipped), `mobile` 261 passed (39 suites), `@saldo/ui` 34 passed.
  `pnpm lint` reports no `lint/…` line. `pnpm typecheck --force` reports no `error TS`.
- Keys reused instead of added (see «Reused keys»): none.
- Anything that differs from this plan, and why:
  - The «Step 2» of Tasks 3–7 gave the wrong failure text. Vitest prints «Error: Cannot find module './…'», not
    «Does the file exist?». The steps now give the real text.
  - The code, the strings and the spec text are as the plan wrote them. The Interfaces table did not change.
  - Note for 3.7c and 3.7d: `accounts.namePlaceholder` has no `pocket` key. `DefaultAccountName` takes any
    `AccountType`, but the first run passes only the four `FIRST_RUN_ACCOUNT_TYPES`, so no default is missing.

## Reused keys

Fill this in during Task 1: one line for each new key that you did not add, with the existing key that you reused.

None. `it.ts` had no key with the Italian text of a new key.

## Keys that stop being read after 3.7

Plan 3.7e deletes these keys when their last reader goes. Each app plan adds the keys that it stops reading.

- `web.auth.recoverSent` (replaced by `web.auth.recoverSentBody` in 3.7b, A10).
- `seed.firstAccount` (replaced by `accounts.namePlaceholder.<type>` through `firstRunAccountName` in 3.7c and 3.7d,
  A3).

## Interfaces for plans 3.7b–3.7e

The writers of plans 3.7b–3.7e read only this section. Every name below exists after this plan.

### Core exports (`@saldo/core`)

| Export | Kind | Signature or value | Read by |
| --- | --- | --- | --- |
| `FirstRunStep` | type | `'start' \| 'period' \| 'cycleDay' \| 'account' \| 'balance' \| 'categories' \| 'importCurrency' \| 'importFile' \| 'importBalances' \| 'permissions' \| 'done'` | 3.7c, 3.7d |
| `FirstRunPlatform` | type | `'web' \| 'phone'` | 3.7c, 3.7d |
| `FirstRunPath` | type | `'fresh' \| 'import'` | 3.7c, 3.7d |
| `FirstRunStepsInput` | type | `{ platform: FirstRunPlatform; path: FirstRunPath; periodKind: PeriodKind }` | 3.7c, 3.7d |
| `StepPosition` | type | `{ current: number; total: number }` | 3.7b, 3.7c, 3.7d |
| `FirstRunAction` | type | `'next' \| 'finish' \| 'home'` | 3.7c, 3.7d |
| `firstRunSteps` | fn | `(input: FirstRunStepsInput) => FirstRunStep[]` — fresh: start, period, [cycleDay if `periodKind === 'cycle'`], account, balance, categories, [permissions on the phone], done; import: start, period, [cycleDay], importCurrency, importFile, importBalances, [permissions on the phone], done | 3.7c, 3.7d |
| `firstRunStepPosition` | fn | `(steps: readonly FirstRunStep[], step: FirstRunStep) => StepPosition \| null` — the chooser is 1; null for `done` and for a step not in `steps` | 3.7c, 3.7d |
| `firstRunStepAction` | fn | `(steps, step) => FirstRunAction` — `'finish'` (writes, label `common.start`) on the step before `done`; `'home'` on `done` | 3.7c, 3.7d |
| `nextFirstRunStep` | fn | `(steps, step) => FirstRunStep \| null` | 3.7c, 3.7d |
| `previousFirstRunStep` | fn | `(steps, step) => FirstRunStep \| null` — null for `start` and `done` | 3.7c, 3.7d |
| `FIRST_RUN_ACCOUNT_TYPES` | const | `['checking', 'debit_card', 'cash', 'savings'] as const` — tile order; the server's zod: `z.enum(FIRST_RUN_ACCOUNT_TYPES)` | 3.7c, 3.7d |
| `FirstRunAccountType` | type | `(typeof FIRST_RUN_ACCOUNT_TYPES)[number]` | 3.7c, 3.7d |
| `FirstRunDefaults` | type | `{ periodKind: PeriodKind; cycleStartDay: number; currency: CurrencyCode; accountType: FirstRunAccountType; selectedCategoryKeys: readonly string[] }` | 3.7c, 3.7d |
| `FIRST_RUN_DEFAULTS` | const | `{ periodKind: 'month', cycleStartDay: 27, currency: 'EUR', accountType: 'checking', selectedCategoryKeys: <the 12 nameKeys of PICKABLE_SEED_CATEGORIES> }` | 3.7c, 3.7d |
| `DefaultAccountName` | type | `(type: AccountType) => string` — the app passes `(type) => t(\`accounts.namePlaceholder.${type}\`)` | 3.7c, 3.7d |
| `accountNameForType` | fn | `(input: { name: string; from: AccountType; to: AccountType; defaultName: DefaultAccountName }) => string` — call on a tile tap; the first draft name is `defaultName(FIRST_RUN_DEFAULTS.accountType)` | 3.7c, 3.7d |
| `firstRunAccountName` | fn | `(name: string, type: AccountType, defaultName: DefaultAccountName) => string` — the name that the write stores | 3.7c (server), 3.7d |
| `FIRST_RUN_PREVIEW_ICONS` | const | `8` | 3.7c |
| `FirstRunCategoryIcon` | type | `{ key: string; icon: string; colorIndex: number }` | 3.7c, 3.7d |
| `FirstRunSummaryInput` | type | `{ periodKind; cycleStartDay; today: LocalDate; accountName: string; accountType: AccountType; openingBalance: MinorUnits; selectedCategoryKeys: readonly string[]; defaultName: DefaultAccountName }` | 3.7c, 3.7d |
| `FirstRunSummary` | type | `{ range: DateRange; elapsed: number; length: number; account: { name; type; balance: MinorUnits }; categories: FirstRunCategoryIcon[]; moreCategories: number; categoryCount: number }` | 3.7c, 3.7d |
| `firstRunSummary` | fn | `(input: FirstRunSummaryInput) => FirstRunSummary` — the web preview and «Tutto pronto» (fresh path). The preview figure is `home.remaining` over a faint 0 (A5), not a field | 3.7c, 3.7d |
| `RegisterStep` | type | `'invite' \| 'identity' \| 'passkey'` | 3.7b |
| `registerSteps` | fn | `(requiresInvite: boolean) => RegisterStep[]` — `['invite', 'identity', 'passkey']` or `['identity', 'passkey']` | 3.7b |
| `registerStepAfter` | fn | `(steps: readonly RegisterStep[], current: RegisterStep) => RegisterStep \| null` | 3.7b |
| `registerStepBefore` | fn | `(steps, current) => RegisterStep \| null` | 3.7b |
| `registerStepPosition` | fn | `(steps, step) => StepPosition \| null` | 3.7b |
| `registerStepForError` | fn | `(code: string \| undefined, steps: readonly RegisterStep[]) => RegisterStep` — replaces the web's `stepForErrorCode` | 3.7b |
| `RETURN_PATH_PREFIXES` | const | `['/home', '/transactions', '/stats', '/accounts', '/budgets', '/profile', '/admin'] as const` — a web test keeps `apps/web/proxy.ts` `config.matcher` equal to it | 3.7b |
| `RETURN_PATH_MAX_LENGTH` | const | `512` | 3.7b |
| `safeReturnPath` | fn | `(raw: string \| null \| undefined) => string \| null` — null means `/home` | 3.7b |
| `CYCLE_START_DAY_CHOICES` | const | `readonly number[]`, 1–28 — the cycle-day grids | 3.7c, 3.7d |
| `CYCLE_START_DAY_MAX` | const (exists) | `28` — the server's zod: `z.number().int().min(1).max(CYCLE_START_DAY_MAX)` (E9) | 3.7c |
| `OnboardingSeedInput['account']` | type (changed) | gains `colorIndex?: number`; pass `accountTypeColorIndex[type]` of `@saldo/ui` (A6) | 3.7c, 3.7d |
| `onboardingSeed`, `PICKABLE_SEED_CATEGORIES`, `seedCategoryId` | exist | unchanged (E11) | 3.7c, 3.7d |
| `currentPeriod` | exists | `(def: PeriodDef, today: LocalDate) => PeriodView` — the period of «Tutto pronto» on the import path, with `plan.transactions.length` | 3.7c, 3.7d |
| `importedBalances`, `importFileValues`, `checkImportLimits`, `IMPORT_LIMITS` | exist | the import path of the first run (E13) | 3.7c |

Phone route of each step (3.7d keeps this map in the app; the ids come from core): `start` → `/start`, `period` →
`/period`, `cycleDay` → `/cycle-day`, `account` → `/account-details`, `balance` → `/balance`, `categories` →
`/categories`, `importCurrency` → `/import-currency`, `importFile` → `/import-file`, `importBalances` →
`/import-balances`, `permissions` → `/permissions`, `done` → `/done` (new).

### New and changed i18n keys

A server component that calls `t()` needs no group. A client component reads only the group named in the last
column, so that group must carry the key. 3.7b creates `apps/web/src/i18n/authMessages.ts`; 3.7c creates
`apps/web/src/i18n/onboardingMessages.ts` (A11). The phone reads every key through `react-i18next`: no group.

| Key | Status | it (exact) | Read by | Web client group |
| --- | --- | --- | --- | --- |
| `web.auth.passkeyWaitingTitle` | new | Conferma con impronta, volto o PIN… | 3.7b (login, register passkey step, `/auth/mobile`) | `authMessages` |
| `web.auth.passkeyWaitingBody` | new | La finestra del browser è aperta. | 3.7b | `authMessages` |
| `web.auth.noAccount` | new | Non hai un account? | 3.7b (login) | `authMessages` |
| `web.auth.registerLink` | new | Registrati | 3.7b (login) | `authMessages` |
| `web.auth.artBody` | new | Le tue spese, periodo per periodo. Sul tuo server, sui tuoi dispositivi. | 3.7b (art column), 3.7c (`/setup`) | `authMessages` |
| `web.auth.artPasskey` | new | Niente password: passkey | 3.7b, 3.7c (`/setup`) | `authMessages` |
| `web.auth.artSync` | new | Telefono e web sincronizzati | 3.7b, 3.7c (`/setup`) | `authMessages` |
| `web.auth.artOwnServer` | new | I dati restano sul tuo server | 3.7b, 3.7c (`/setup`) | `authMessages` |
| `web.auth.recoverSentTitle` | new | Controlla la posta | 3.7b (recover) | `authMessages` |
| `web.auth.recoverSentBody` | new | Se {{email}} ha un account con email verificata su questo server, è arrivato un link per aggiungere una nuova passkey. Vale 15 minuti. | 3.7b (recover) | `authMessages` |
| `web.auth.invitePlaceholder` | new | XXXX-XXXX-XXXX-XXXX | 3.7b (register, `/auth/mobile`) | `authMessages` |
| `web.auth.namePlaceholder` | new | Sara | 3.7b (register, `/auth/mobile`) | `authMessages` |
| `web.auth.recoverLink` | value | Ho perso la passkey | 3.7b (login) | `authMessages` |
| `web.auth.recoverTitle` | value | Recupera l’accesso | 3.7b (recover) | `authMessages` |
| `web.auth.recoverBody` | value | Scrivi la tua email: se è verificata, ti mandiamo un link per creare una nuova passkey su questo dispositivo. | 3.7b (recover) | `authMessages` |
| `web.auth.recoverSubmit` | value (it) | Invia il link | 3.7b (recover) | `authMessages` |
| `web.auth.backToSignIn` | value (it) | Torna ad Accedi | 3.7b (recover) | `authMessages` |
| `onboarding.currencyLine` | new | Valuta: {{name}} · {{code}} | 3.7c, 3.7d (balance step) | `onboardingMessages` |
| `onboarding.doneTitle` | new | Tutto pronto | 3.7c, 3.7d | `onboardingMessages` |
| `onboarding.doneBody_one` / `_other` | new | {{account}} con {{amount}}, periodo dal {{start}} al {{end}}, {{count}} categoria / categorie. In Home trovi i prossimi passi: aggiungi la prima spesa, imposta un budget. | 3.7c, 3.7d (fresh path) | `onboardingMessages` |
| `onboarding.doneImportBody_one` / `_other` | new | {{count}} transazione importata / transazioni importate, periodo dal {{start}} al {{end}}. In Home trovi i prossimi passi. | 3.7c, 3.7d (import path) | `onboardingMessages` |
| `onboarding.goHome` | new | Vai alla Home | 3.7c, 3.7d | `onboardingMessages` |
| `onboarding.previewTitle` | new | Anteprima della tua Home | 3.7c | `onboardingMessages` |
| `onboarding.previewHint` | new | Cambia le risposte a sinistra: la Home si aggiorna. | 3.7c | `onboardingMessages` |
| `onboarding.previewMore` | new | +{{count}} | 3.7c | `onboardingMessages` |
| `onboarding.restoreOnPhone` | new | Il ripristino di un backup si fa dall’app sul telefono. | 3.7c | `onboardingMessages` |

Existing keys that the groups must carry too (Task 1, Step 1, lists their use):

- `authMessages` (3.7b; 3.7c adds `setup` for `/setup`): `web.auth` (the whole object), `sync.signIn`,
  `sync.cancelled`, `onboarding.step`, `common.back`, `common.continue`, `common.loading`.
- `onboardingMessages` (3.7c): `onboarding` (the whole object), `period.kind_*`, `period.kindBody_*`,
  `accountTypes`, `accounts.namePlaceholder`, `seed`, `home.remaining`, `home.dayOf`, `home.noMovementNote`,
  `common`, `currencyPicker`, and for the import path the groups of `importMessages` (`csvImport`,
  `io.importSection`, `web.form`, `web.status`).
