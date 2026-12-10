# Card settle prompt

Spec: `docs/superpowers/specs/2026-12-10-card-settle-prompt.html`. It changes POC spec §4.1 (Settings), §5.3 (credit
card) and §6 (Preferences).

**Goal.** On the charge day of a credit card, the phone asks whether to record the payment of the statement. «Registra
il saldo» opens the «Salda carta» form. «Non ora» asks again the next day, for three days at most. A global setting
turns it on and off.

**Decisions.** The user chose the «Estratto» variant on 2026-12-10, from
`docs/superpowers/mockups/2026-12-10-card-settle-prompt-variants.html`. The user decided U1–U5 of the spec. Claude
decided C1–C13. These are not confirmed by the user yet. The spec lists them in §07.

**Tests.** The window and the «asked» rule are date logic, so `@saldo/core` gets unit tests first (AGENTS.md «Tests»,
case 1). The new settings column gets one integration test on real SQLite (case 2). The sheets get no component test.

**Commands.** Run the gates without a filter: `rtk proxy pnpm lint`, `rtk proxy pnpm typecheck`,
`rtk proxy pnpm test`. Without `rtk`, drop the `rtk proxy` prefix.

## Task 1: the setting in core

- [x] In `packages/core/src/entities.ts`, add `cardSettlePrompt: z.boolean().nullable().optional()` to
  `settingsSchema`, after `timeZone`. Give it a doc comment: `null` or absent means «not asked yet»; the prompt runs
  only when `true`.
- [x] Make sure that every place that builds a `Settings` value still typechecks (`rtk proxy pnpm typecheck`). Do not
  add the field to the web `settingInputSchema`: the web has no switch (spec C10).

## Task 2: the rule in core (TDD)

- [x] Write `packages/core/src/cardSettle.test.ts` first. Cover the cases in spec §05: day −1, 0, 1, 2 and 3;
  asked today and asked yesterday; paid in full; paid in part; no close day; no charge day; archived card; not a
  credit card; paying account archived or missing; close on 28 November and charge on 15 December; two cards in
  `sortOrder`. Add `needsCardSettleChoice` cases: `true` and `false` stored, `null`, absent, no card with a charge
  day, an archived card only.
- [x] Run the test. Make sure that it fails because the module does not exist.
- [x] Write `packages/core/src/cardSettle.ts` with `CARD_SETTLE_PROMPT_DAYS = 3`, `CardSettlePrompt`,
  `cardSettlePromptKey(accountId, closeDate)`, `cardSettlePrompts(accounts, txs, today, asked)` and
  `needsCardSettleChoice(settings, accounts)`. Build on `creditStatementDue`, `creditCardDue`, `accountBalances`,
  `paymentAccountCandidates` and `diffDays`. Do not copy their logic.
- [x] Export the new names from `packages/core/src/index.ts`.
- [x] Run `pnpm --filter @saldo/core test`. Make sure that all tests pass.

## Task 3: the strings

- [x] Add the keys of spec §06 to `packages/i18n/src/locales/it.ts` and `en.ts`, with the exact text of the spec.
- [x] Add the same keys to `fr.ts`, `de.ts`, `sv.ts`, `es.ts` and `pt.ts`, translated from `en`. Keep every
  `{{variable}}`.
- [x] Run `pnpm --filter @saldo/i18n test`. Make sure that the parity test passes.

## Task 4: the column on the phone

- [x] In `apps/mobile/src/db/schema.ts`, add `cardSettlePrompt: integer('card_settle_prompt', { mode: 'boolean' })`
  to `settings`. It is nullable.
- [x] Run `pnpm --filter mobile db:generate`. Commit the new `drizzle/0005_*.sql`, its snapshot, `_journal.json` and
  `migrations.js`.
- [x] Make sure that the repository maps the column both ways, and that pull and push carry it (`toEntity`, the sync
  apply). Fix the mapping if a `null` column does not parse.
- [x] Add one test to the settings repository tests on the real SQLite of `src/db/testing.ts`: `update({
  cardSettlePrompt: true })` reads back `true`, and a row written without the field reads back `null`.

## Task 5: the «asked» store on the phone

- [x] Add `apps/mobile/src/features/accounts/cardSettleAsked.ts`. It reads and writes the kv key `cardSettleAsked`
  (JSON `Record<string, LocalDate>`, spec C4). `markAsked(kv, key, today)` writes the day and drops entries older
  than 62 days.

## Task 6: the sheets

- [x] Add `apps/mobile/src/features/accounts/CardSettleSheet.tsx`, the «Estratto» variant (spec §04). Use
  the frame of `ConfirmDialog`: `Modal`, `dialogScrim`, the handle, `surface`, `radii.dialog`. Inside: the card's icon
  box, the title, the subtitle by day, the amount at `amountXl`, the facts box on `raised` (the «Da» row only with a
  payment account), the ink button «Registra il saldo», «Non ora», and the footnote by day. Figures go through
  `useHiddenMoney`.
- [x] The overlay tap and the back gesture call «Non ora» (spec C3).
- [x] The ask (spec C8) is a `ConfirmDialog`: «Chiedere di saldare le carte?», the body, «Sì, chiedimelo», «No,
  grazie».

## Task 7: the gate

- [x] Add `apps/mobile/src/features/accounts/CardSettleGate.tsx`, mounted in `apps/mobile/app/(tabs)/_layout.tsx` after
  `IntroGate`.
- [x] Hold it while the recap or the first-run intro is on screen. Give `IntroGate` an `onBusyChange` prop, like
  `PeriodRecapGate`.
- [x] Show a sheet only while the current route is one of the four tabs (`usePathname`). A pushed screen never has a
  sheet over it.
- [x] First the ask, when `needsCardSettleChoice` is true. Then, when `settings.cardSettlePrompt === true`, the first
  prompt of `cardSettlePrompts(accounts, rows, today, asked)`. Read the rows up to
  `addDays(today, SETTLEMENT_LOOKAHEAD_DAYS)`, as `CardRemindersGate` does.
- [x] «Registra il saldo»: mark the day, close the sheet, and push `/transaction/new` with
  `settlementParams(creditSettlementDraft(...), t('accounts.settleDescription', …))`. Use the same description code as
  `useAccountDetail`. Move it to a shared helper if needed.
- [x] «Non ora»: mark the day, close the sheet, and show the toast for the day.
- [x] The next card's prompt comes when the first sheet has closed and a tab is on screen again.

## Task 8: the notification tap

- [x] In `apps/mobile/src/navigation/useNotificationRoutes.ts`, send a tapped charge-day reminder to the gate when
  `settings.cardSettlePrompt === true`. Use a small store (for example `cardSettleRequests.ts`) that the gate reads.
- [x] The gate shows that card's prompt even if it was shown today (spec C5). When the card has no prompt (paid, out of
  the window), push `/account/[id]` as today.
- [x] With the setting off or unanswered, keep today's behaviour: the card detail.

## Task 9: Preferences

- [x] In `apps/mobile/app/profile/preferences.tsx`, add the group «Carte di credito» after «Periodo» (spec §04). One row: «Chiedi di saldare le carte», the hint, and a `Toggle`. Under the card, the note.
- [x] The switch is on only when the value is `true`. A change calls `repos.settings.update({ cardSettlePrompt })`.

## Task 10: docs and gates

- [x] POC spec §4.1 Settings: add the `cardSettlePrompt` row with a link to the new spec.
- [x] POC spec §5.3: after «Charge-day reminder», add a bullet «Settle prompt» that points to the new spec. Change
  «Tapping it opens the card detail» to say that the prompt opens when the setting is on.
- [x] Mockup: add the «★ Scelta» variant (default), a copy of «Estratto» with the final strings.
- [x] `rtk proxy pnpm lint`: no `lint/…` lines.
- [x] `rtk proxy pnpm typecheck`: all tasks pass.
- [x] `rtk proxy pnpm test`: all suites pass.
- [ ] After the migration, restart Metro with `--clear` and delete the simulator's `saldo.db` before a manual run
  (AGENTS.md «Commands»).
