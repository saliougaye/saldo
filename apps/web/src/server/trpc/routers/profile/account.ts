import { z } from 'zod';
import { type EmailRowState, emailRowState } from '../../../../features/profile/emailRow';
import { MAX_DISPLAY_NAME_LENGTH, renameAccount } from '../../../auth/displayName';
import { normaliseEmail } from '../../../auth/email';
import { cancelEmailChange, pendingEmailChange, startEmailChange } from '../../../auth/emailChange';
import { mailEnabled } from '../../../mail/mailer';
import { router, userProcedure } from '../../init';
import { invalidInput, unwrapWrite } from '../../writeFailed';

/** The reasons a change of address can be refused (the answer never says whether another account has it). */
type EmailChangeResult =
  | { ok: true }
  | { ok: false; error: 'same' | 'later' | 'reauth' | 'failed' };

/**
 * Profilo → Account (§17.1.4, §17.1.7, redesign 3.6): the name, the address and a pending change. The account is
 * the session's, never an id from the input.
 */
export const accountRouter = router({
  get: userProcedure.query(async ({ ctx }) => {
    const emailState: EmailRowState = emailRowState({
      email: ctx.user.email,
      emailVerified: ctx.user.emailVerified,
      mailEnabled: await mailEnabled(ctx.db),
    });
    // A real address on a server that can mail: the only case where a change can be proved.
    const canChangeEmail = emailState === 'verified' || emailState === 'canVerify';
    const pending = canChangeEmail ? await pendingEmailChange(ctx.db, ctx.user.id, ctx.now) : null;
    return {
      name: ctx.user.displayName,
      maxNameLength: MAX_DISPLAY_NAME_LENGTH,
      email: emailState === 'synthetic' ? null : ctx.user.email,
      emailState,
      canChangeEmail,
      pendingEmail: pending?.email ?? null,
    };
  }),
  /** `empty` and `tooLong` are `renameAccount`'s reasons; the form shows its own line for each. */
  rename: userProcedure
    .input(z.object({ name: z.string().max(200) }))
    .mutation(async ({ ctx, input }) => {
      const result = await renameAccount(ctx.db, ctx.user.id, input.name, ctx.now);
      return unwrapWrite(result.ok ? result : { ok: false as const, error: result.reason });
    }),
  /** The rules are `startEmailChange`'s, the same ones `POST /api/me/email` applies. */
  requestEmailChange: userProcedure
    .input(z.object({ email: z.string().max(320) }))
    .mutation(async ({ ctx, input }) => {
      const email = normaliseEmail(input.email);
      if (email === null) throw invalidInput();
      const result = await startEmailChange(ctx.db, {
        userId: ctx.user.id,
        currentEmail: ctx.user.email,
        newEmail: email,
        acceptLanguage: ctx.acceptLanguage,
        sessionCreatedAt: ctx.user.sessionCreatedAt,
        now: ctx.now,
      });
      let answer: EmailChangeResult = { ok: true };
      if (!result.ok) {
        answer = {
          ok: false,
          error:
            result.reason === 'unchanged'
              ? 'same'
              : result.reason === 'reauth'
                ? 'reauth'
                : result.reason === 'rate_limited'
                  ? 'later'
                  : 'failed',
        };
      }
      return unwrapWrite(answer);
    }),
  cancelEmailChange: userProcedure.mutation(async ({ ctx }) => {
    await cancelEmailChange(ctx.db, ctx.user.id);
    return { ok: true as const };
  }),
});
