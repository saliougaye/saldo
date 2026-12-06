import { initTRPC, TRPCError } from '@trpc/server';
import { isAdmin } from '../auth/admin';
import type { TrpcContext } from './context';
import { WriteFailed } from './writeFailed';

const t = initTRPC.context<TrpcContext>().create({
  /**
   * `data.reason` is the one thing a client needs to explain a refused write (spec §05). Nothing
   * else is added: the stack stays out of production responses, as tRPC does by default.
   */
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        reason: error.cause instanceof WriteFailed ? error.cause.reason : null,
      },
    };
  },
});

export const router = t.router;
export const createCallerFactory = t.createCallerFactory;

/**
 * A procedure with no session (redesign 3.7c, C11). Only `/setup` uses it, while the instance has no account. Each
 * one has a rate limit and a guard of its own: nothing here checks who calls.
 */
export const publicProcedure = t.procedure;

/** Every procedure that reads or writes a user's data. No procedure takes a user id as input. */
export const userProcedure = t.procedure.use(({ ctx, next }) => {
  if (ctx.user === null) throw new TRPCError({ code: 'UNAUTHORIZED' });
  return next({ ctx: { ...ctx, user: ctx.user } });
});

/**
 * The role read with the session is good for a render only (`session.ts`), so this asks the
 * database again on every call, as the admin Server Actions do.
 */
export const adminProcedure = userProcedure.use(async ({ ctx, next }) => {
  if (!(await isAdmin(ctx.db, ctx.user.id))) throw new TRPCError({ code: 'FORBIDDEN' });
  return next();
});
