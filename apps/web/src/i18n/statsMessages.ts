import type { Messages } from '@saldo/i18n';

/**
 * The part of a catalog that the Statistics islands read (0.3e-1's decision 7): a client component gets these
 * namespaces, not the seven catalogs, and builds its own `t` over them with `makeTranslator`.
 */
export type StatsMessages = Pick<Messages, 'stats' | 'period' | 'common' | 'tabs'> & {
  web: Pick<Messages['web'], 'status' | 'shell'>;
  /** «Togli il filtro», «Importa da CSV». */
  transactions: Pick<Messages['transactions'], 'removeFilter' | 'importCsv'>;
  /** «Importo» in a tooltip of the money flow; «oggi» under «Giorno per giorno». */
  txForm: Pick<Messages['txForm'], 'amount' | 'today'>;
  /** «meno», «più»: the scale of the calendar of «Giorno per giorno» on the phone. */
  home: Pick<Messages['home'], 'heatLess' | 'heatMore'>;
  /** «{{count}} voci»: the rows of a category (plan 3.3a, «Reused keys»). */
  categories: Pick<Messages['categories'], 'uses_one' | 'uses_other'>;
  /** «Periodi precedenti». */
  budgets: Pick<Messages['budgets'], 'previousPeriods'>;
};

export function statsMessages(catalog: Messages): StatsMessages {
  return {
    stats: catalog.stats,
    period: catalog.period,
    common: catalog.common,
    tabs: catalog.tabs,
    web: { status: catalog.web.status, shell: catalog.web.shell },
    transactions: {
      removeFilter: catalog.transactions.removeFilter,
      importCsv: catalog.transactions.importCsv,
    },
    txForm: { amount: catalog.txForm.amount, today: catalog.txForm.today },
    home: { heatLess: catalog.home.heatLess, heatMore: catalog.home.heatMore },
    categories: {
      uses_one: catalog.categories.uses_one,
      uses_other: catalog.categories.uses_other,
    },
    budgets: { previousPeriods: catalog.budgets.previousPeriods },
  };
}
