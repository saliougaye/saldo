import { IMPORT_LIMITS } from '@saldo/core';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { env } from '../../../../src/server/env';
import { rejectByContentLength } from '../../../../src/server/http/bodyLimit';
import { ApiError } from '../../../../src/server/http/errors';
import { isSameOriginWrite } from '../../../../src/server/http/sameOrigin';
import { log } from '../../../../src/server/log';
import { createContext } from '../../../../src/server/trpc/context';
import { appRouter } from '../../../../src/server/trpc/router';

export const runtime = 'nodejs';

/**
 * The largest body that a tRPC call may declare (review 3.6 R5): the 2 MB import file, which JSON escapes can double,
 * with room for its choices. A larger `Content-Length` is a 413 before tRPC reads the stream.
 */
const MAX_BODY_BYTES = 4 * IMPORT_LIMITS.bytes;

function handler(request: Request): Promise<Response> {
  if (!isSameOriginWrite(request, env().publicUrl)) {
    log('http', 'refused a tRPC write from another origin', {
      origin: request.headers.get('origin'),
    });
    return Promise.resolve(
      new ApiError(403, 'forbidden_origin', 'This request comes from another site').toResponse(),
    );
  }
  try {
    rejectByContentLength(request, MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof ApiError) return Promise.resolve(error.toResponse());
    throw error;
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
