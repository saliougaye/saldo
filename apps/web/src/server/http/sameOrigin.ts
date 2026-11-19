/**
 * Spec §06: the cross-site guard the Server Actions had (`allowedOrigins` from `PUBLIC_URL`), for
 * `/api/trpc`. Only a `POST` can change data, and a browser always sends `Origin` on a `POST` from
 * `fetch`, so a missing header is refused too. A `GET` passes: it changes nothing, and with no CORS
 * header another site cannot read the answer.
 */
export function isSameOriginWrite(request: Request, publicUrl: string): boolean {
  if (request.method !== 'POST') return true;
  const origin = request.headers.get('origin');
  return origin !== null && origin === new URL(publicUrl).origin;
}
