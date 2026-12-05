import { SYNC_SCHEMA_VERSION } from '@saldo/core';
import { instanceRows } from '../../../../features/admin/instanceView';
import { adminScope } from '../../../admin/scope';
import { env } from '../../../env';
import { API_VERSION, APP_VERSION } from '../../../version';
import { adminProcedure, router } from '../../init';

/** Admin → Istanza (§17.1.7, redesign 3.6d): what the server is, from the build and the environment. Read only. */
export const adminInstanceRouter = router({
  get: adminProcedure.query(async ({ ctx }) => {
    const { t, say } = await adminScope(ctx);
    const { attachmentStorage, publicUrl, defaultTimeZone } = env();
    const rows = instanceRows({
      version: APP_VERSION,
      apiVersion: API_VERSION,
      schemaVersion: SYNC_SCHEMA_VERSION,
      storageKind: attachmentStorage.kind,
      publicUrl,
      defaultTimeZone,
    });
    return {
      rows: rows.map((row) => ({
        id: row.id,
        label: t(row.labelKey),
        value: say(row.value),
        note: row.subtitle === null ? null : say(row.subtitle),
      })),
    };
  }),
});
