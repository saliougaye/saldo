import { router } from '../../init';
import { accountRouter } from './account';
import { profileCategoriesRouter } from './categories';
import { profileImportRouter } from './import';
import { profileMenuProcedure } from './menu';
import { preferencesRouter } from './preferences';
import { profileRecurrencesRouter } from './recurrences';
import { profileTagsRouter } from './tags';

/** Profilo (redesign 3.6): the frame's menu and one sub-router for each page. */
export const profileRouter = router({
  menu: profileMenuProcedure,
  preferences: preferencesRouter,
  account: accountRouter,
  categories: profileCategoriesRouter,
  tags: profileTagsRouter,
  recurrences: profileRecurrencesRouter,
  import: profileImportRouter,
});
