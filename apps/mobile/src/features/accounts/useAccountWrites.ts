import { type Account, goalRestoreSnapshot } from '@saldo/core';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../components/Toast';
import { archiveAccount, restoreAccount } from '../../db/adminService';
import { useRepositories } from '../../db/DatabaseProvider';
import { restoreGoal, undoGoalRestore } from '../../db/goalService';
import { usePeriod } from '../period/PeriodProvider';

export interface AccountWrites {
  /** «Archivia conto». False when it was refused (the account still holds open goals). */
  archive(account: Account): boolean;
  /** «Ripristina conto». */
  restoreAccount(account: Account): boolean;
  /** «Ripristina obiettivo». False when its account is archived: the toast says so. */
  restoreGoal(goal: Account): boolean;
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
  };
}
