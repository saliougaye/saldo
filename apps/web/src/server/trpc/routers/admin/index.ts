import { router } from '../../init';
import { adminAccountsRouter } from './accounts';
import { adminInstanceRouter } from './instance';
import { adminInvitesRouter } from './invites';
import { adminMcpRouter } from './mcp';
import { adminSettingsRouter } from './settings';

/** Admin (redesign 3.6, D13): the pages under `/admin/*`. Every procedure is an `adminProcedure`. */
export const adminRouter = router({
  accounts: adminAccountsRouter,
  invites: adminInvitesRouter,
  instance: adminInstanceRouter,
  settings: adminSettingsRouter,
  mcp: adminMcpRouter,
});
