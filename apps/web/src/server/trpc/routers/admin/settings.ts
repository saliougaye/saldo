import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import {
  lockedVariables,
  registrationChoices,
  type SettingsInput,
  type SettingsPanelId,
} from '../../../../features/admin/settingsView';
import { adminScope } from '../../../admin/scope';
import { accountDetail } from '../../../auth/admin';
import { instanceInfo } from '../../../instance';
import { sendTestEmail } from '../../../mail/testEmail';
import { testEmailThrottle } from '../../../mail/testThrottle';
import { readServerSettings, smtpView } from '../../../settings/serverSettings';
import { removeSmtp, saveInstanceName, saveRegistration, saveSmtp } from '../../../settings/write';
import { adminProcedure, router } from '../../init';
import { unwrapWrite, WriteFailed } from '../../writeFailed';

/**
 * Admin → Impostazioni (§17.1.8, redesign 3.6d): the name, the registration mode and the mail server, on one page.
 * `locked` is decided in `settings/write.ts` from the environment, never from what the page showed. No answer holds
 * the SMTP password or its envelope: `get` reads `smtpView`, and every write answers `{ ok: true }`.
 */
export const adminSettingsRouter = router({
  get: adminProcedure.query(async ({ ctx }) => {
    const [server, smtp, { t }] = await Promise.all([
      readServerSettings(ctx.db),
      smtpView(ctx.db),
      adminScope(ctx),
    ]);
    const input: SettingsInput = {
      instanceName: server.instanceName,
      registration: server.registration,
      smtp,
    };
    // The lock note names the variables; the SMTP group never shows a value (the password is one of them).
    const lockText = (id: SettingsPanelId): string | null => {
      const variables = lockedVariables(id, input);
      if (variables.length === 0) return null;
      const names = variables
        .map((variable) =>
          variable.value === null ? variable.name : `${variable.name}=${variable.value}`,
        )
        .join(', ');
      return t(
        variables.length === 1 ? 'admin.settings.locked.body' : 'admin.settings.locked.bodyGroup',
        { variables: names },
      );
    };
    return {
      name: { value: server.instanceName.value, locked: lockText('name') },
      registration: {
        value: server.registration.value,
        locked: lockText('registration'),
        choices: registrationChoices().map((choice) => ({
          value: choice.value,
          label: t(choice.labelKey),
          note: t(choice.noteKey),
        })),
      },
      smtp: { value: smtp.value, locked: lockText('smtp'), hasRow: smtp.source === 'database' },
    };
  }),

  /** The empty string clears the name: it falls back to `WEBAUTHN_RP_NAME`. */
  saveName: adminProcedure
    .input(z.object({ name: z.string().max(200) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveInstanceName(ctx.db, ctx.user.id, input.name, ctx.now)),
    ),

  /** D12: the page calls it on a tap. The mode is checked in `saveRegistration`. */
  saveRegistration: adminProcedure
    .input(z.object({ mode: z.string().max(40) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveRegistration(ctx.db, ctx.user.id, input.mode, ctx.now)),
    ),

  /** `password`: absent keeps the stored one, a string replaces it, `null` removes it. */
  saveSmtp: adminProcedure
    .input(
      z.object({
        host: z.string().max(400),
        port: z.string().max(10),
        user: z.string().max(400),
        from: z.string().max(400),
        password: z.string().max(2_000).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveSmtp(ctx.db, ctx.user.id, input, ctx.now)),
    ),

  removeSmtp: adminProcedure.mutation(async ({ ctx }) =>
    unwrapWrite(await removeSmtp(ctx.db, ctx.user.id)),
  ),

  /**
   * D17: no recipient. The message goes to the admin's own address, read from the database now (the session's copy
   * may be older), in their language, with the saved configuration. A14: one call every 10 seconds for each admin.
   * On failure `detail` is the transport's own message: only an admin gets this answer.
   */
  sendTest: adminProcedure.mutation(async ({ ctx }) => {
    if (!testEmailThrottle.allow(ctx.user.id, ctx.now.getTime())) {
      throw new TRPCError({
        code: 'TOO_MANY_REQUESTS',
        message: 'tooSoon',
        cause: new WriteFailed('tooSoon'),
      });
    }
    const [{ t }, instance, account] = await Promise.all([
      adminScope(ctx),
      instanceInfo(ctx.db),
      accountDetail(ctx.db, ctx.user.id),
    ]);
    return sendTestEmail(ctx.db, { email: account?.email ?? ctx.user.email, t, instance });
  }),
});
