// apps/web/src/ui/composer/types.ts
import type {
  CurrencyCode,
  LocalDate,
  MinorDigits,
  PayeeSuggestion,
  PeriodDef,
  TransactionFormValues,
} from '@saldo/core';
import type { AppLocale } from '@saldo/i18n/format';
import type { IconName } from '@saldo/ui';
import type { DatePickerStrings } from '../DatePicker';
import type { CategoryOption } from '../form/CategoryGrid';

export interface ComposerAccount {
  id: string;
  name: string;
  icon: IconName;
  colour: string;
  /** The balance, formatted by the page: «4620,15 €». */
  balanceLabel: string;
}

/** The day picker's strings, and the composer's own. */
export interface ComposerStrings extends DatePickerStrings {
  bar: string;
  amount: string;
  expense: string;
  income: string;
  switchToIncome: string;
  switchToExpense: string;
  where: string;
  whereShort: string;
  category: string;
  account: string;
  tag: string;
  note: string;
  notePlaceholder: string;
  add: string;
  cancel: string;
  /** Already filled with the range: «Periodo in corso, 27 ott – 26 nov.» */
  periodLine: (date: LocalDate) => string;
  newTagPlaceholder: string;
  createTag: (name: string) => string;
  missing: { amount: string; account: string; category: string };
  /** «19 nov» for the date chip. */
  shortDate: (date: LocalDate) => string;
}

/** A category of the composer. With `kind`, it shows only for an expense or only for an income. */
export interface ComposerCategory extends CategoryOption {
  kind?: 'expense' | 'income';
}

/** The categories that the composer offers for the kind of the form. */
export function categoriesFor(
  categories: readonly ComposerCategory[],
  kind: 'expense' | 'income' | 'transfer',
): readonly ComposerCategory[] {
  return categories.filter((category) => category.kind === undefined || category.kind === kind);
}

/** What a page gives the composer and the mobile sheet. They read; they never write. */
export interface ComposerProps {
  today: LocalDate;
  def: PeriodDef;
  currency: CurrencyCode;
  minorDigits: MinorDigits;
  locale: AppLocale;
  accounts: readonly ComposerAccount[];
  categories: readonly ComposerCategory[];
  tags: readonly { id: string; name: string }[];
  /** The account a new transaction starts on (the last used, or the first). */
  defaultAccountId: string | null;
  /** Home: the chosen day of the calendar presets the date (docs/redesign.md 3.1). */
  presetDate?: LocalDate;
  /** «Dove» suggestions for a query, and the quick chips of the bar. */
  suggest: (query: string) => readonly PayeeSuggestion[];
  recent: readonly PayeeSuggestion[];
  /** Creates a tag and answers its id, or null when it failed. */
  onCreateTag: (name: string) => Promise<string | null>;
  /**
   * Opens and closes the composer or the sheet from outside (Home: «Per iniziare», an empty day, the `N` of the
   * shell). Absent, the component keeps its own state.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Saves. Answers true when it worked: the composer then empties itself. */
  onSubmit: (values: TransactionFormValues, note: string) => Promise<boolean>;
  strings: ComposerStrings;
}
