import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { env } from '../../../../src/server/env';
import { ApiError } from '../../../../src/server/http/errors';
import { isSameOriginWrite } from '../../../../src/server/http/sameOrigin';
import { log } from '../../../../src/server/log';
import { createContext } from '../../../../src/server/trpc/context';
import { appRouter } from '../../../../src/server/trpc/router';

export const runtime = 'nodejs';

function handler(request: Request): Promise<Response> {
  if (!isSameOriginWrite(request, env().publicUrl)) {
    log('http', 'refused a tRPC write from another origin', {
      origin: request.headers.get('origin'),
    });
    return Promise.resolve(
      new ApiError(403, 'forbidden_origin', 'This request comes from another site').toResponse(),
    );
  }
  return fetchRequestHandler({
    endpoint: '/api/trpc',
    req: request,
    router: appRouter,
    createContext: () => createContext({ headers: request.headers }),
    onError({ error, path }) {
      // A refusal (401, 403, a refused write) is an answer, not a fault. Only a crash is logged.
      if (error.code === 'INTERNAL_SERVER_ERROR') {
        console.error(`[saldo] tRPC ${path ?? '?'} failed`, error);
      }
    },
  });
}

export { handler as GET, handler as POST };
