import { type Account, type CloseGoalUndo, goalRestoreSnapshot } from '@saldo/core';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../components/Toast';
import { archiveAccount, restoreAccount } from '../../db/adminService';
import { db } from '../../db/client';
import { useRepositories } from '../../db/DatabaseProvider';
import { closeGoal, restoreGoal, undoCloseGoal, undoGoalRestore } from '../../db/goalService';
import { usePeriod } from '../period/PeriodProvider';

export interface AccountWrites {
  /** «Archivia conto». False when it was refused (the account still holds open goals). */
  archive(account: Account): boolean;
  /** «Ripristina conto». */
  restoreAccount(account: Account): boolean;
  /** «Ripristina obiettivo». False when its account is archived: the toast says so. */
  restoreGoal(goal: Account): boolean;
  /**
   * «Tornano liberi» and the close of an empty goal (redesign 3.5, D6): the toast has «Annulla», a full revert (D7).
   * `amount` is the formatted balance (hidden mode), null for an empty goal. False when the close was refused.
   */
  closeGoal(goal: Account, amount: string | null): boolean;
  /** The toast after «Li ho spesi»: `closeGoalWithExpense` wrote the expense and the close. */
  spentClosed(undo: CloseGoalUndo, amount: string): void;
}

/**
 * The writes of Conti and «Archivio» (redesign 3.4). Each one writes, then shows the toast with «Annulla», which
 * writes the change back. A refused «Annulla» does nothing more: the goal stays open.
 */
export function useAccountWrites(): AccountWrites {
  const { t } = useTranslation();
  const toast = useToast();
  const repos = useRepositories();
  const { today } = usePeriod();
  const undo = (onPress: () => void) => ({
    label: t('common.undo'),
    onPress: () => {
      try {
        onPress();
      } catch {
        // The state changed under the toast (a goal is not empty any more): nothing to write back.
      }
    },
  });

  // «Annulla» of a close checks the token against the stored rows (`canUndoCloseGoal`): a refusal says so.
  const undoClose = (token: CloseGoalUndo) => ({
    label: t('common.undo'),
    onPress: () => {
      try {
        undoCloseGoal(db, repos, token, Date.now());
      } catch {
        toast.show(t('common.undoFailed'));
      }
    },
  });

  return {
    archive(account) {
      try {
        archiveAccount(repos, account.id, new Date().toISOString());
      } catch {
        return false;
      }
      toast.show(
        t('accounts.archivedToast', { name: account.name }),
        undo(() => restoreAccount(repos, account.id)),
      );
      return true;
    },
    restoreAccount(account) {
      try {
        restoreAccount(repos, account.id);
      } catch {
        return false;
      }
      // «Annulla» archives it again: «archiviato il» then reads today.
      toast.show(
        t('accounts.restored', { name: account.name }),
        undo(() => archiveAccount(repos, account.id, new Date().toISOString())),
      );
      return true;
    },
    restoreGoal(goal) {
      const snapshot = goalRestoreSnapshot(goal);
      try {
        restoreGoal(repos, goal.id, today);
      } catch {
        toast.show(t('goals.parentArchived'));
        return false;
      }
      toast.show(
        t('accounts.restored', { name: goal.name }),
        undo(() => undoGoalRestore(repos, goal.id, snapshot, today)),
      );
      return true;
    },
    closeGoal(goal, amount) {
      let token: CloseGoalUndo;
      try {
        // Read before the close: every row it writes is stamped at this instant or later (`canUndoCloseGoal`).
        token = closeGoal(db, repos, goal.id, today, new Date().toISOString());
      } catch {
        return false;
      }
      toast.show(
        amount === null ? t('goals.closed') : t('goals.closedFreeToast', { amount }),
        undoClose(token),
      );
      return true;
    },
    spentClosed(undo, amount) {
      toast.show(t('goals.closedSpentToast', { amount }), undoClose(undo));
    },
  };
}
