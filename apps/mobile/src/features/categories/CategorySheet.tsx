import {
  type ArchiveCategoryUndo,
  amountBufferToMinor,
  type Category,
  type CategoryListRow,
  categoryLook,
  categoryParentCandidates,
  emptyCategoryForm,
  getCurrency,
  minorToAmountBuffer,
} from '@saldo/core';
import { categoryIconGroups, type IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AmountInput } from '../../components/AmountInput';
import { AppearanceSheet } from '../../components/AppearanceSheet';
import { SecondaryButton } from '../../components/Button';
import { ErrorNote } from '../../components/ErrorNote';
import { ChipGroup, FormField, SheetRoute } from '../../components/form';
import { IconBox } from '../../components/ListRow';
import { Segmented } from '../../components/Segmented';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { saveCategoryForm } from '../../db/adminService';
import { db } from '../../db/client';
import { useRepositories } from '../../db/DatabaseProvider';
import { useSettings } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { ArchiveCategoryConfirm } from './ArchiveCategoryConfirm';

/** «Nessuna · è una categoria principale»: the chip of a top-level category. */
const NO_PARENT = '';

export interface CategorySheetProps {
  /** Null for «Nuova categoria». */
  category: Category | null;
  /** The direction of a new category (F12); ignored on an edit. */
  direction: Category['direction'];
  /** Every stored category, archived included: the candidates, the look of a parent, the targets of a move. */
  categories: readonly Category[];
  /**
   * The row of `categoryListView` for an edit: the category's own budget and its counts. Read once, when the sheet
   * opens: the caller waits until the list is loaded.
   */
  row: CategoryListRow | null;
  /** «Archivia» of an edit (F9). */
  onArchived?: (undo: ArchiveCategoryUndo | null) => void;
}

/**
 * The category sheet of redesign 3.6 (§6.19, mockup `catform`): a preview that opens the look, the direction of a
 * new category, the name, the parent and the optional budget. A subcategory takes its parent's look (D5). The writes
 * are `saveCategoryForm`; every rule is a core call.
 */
export function CategorySheet({
  category,
  direction: startDirection,
  categories,
  row,
  onArchived,
}: CategorySheetProps) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const toast = useToast();
  const locale = useAppLocale();
  const repos = useRepositories();
  const currency = useSettings()?.currency ?? 'EUR';
  const { minorDigits } = getCurrency(currency);
  const defaults = emptyCategoryForm();

  const [name, setName] = useState(category?.name ?? '');
  const [direction, setDirection] = useState(category?.direction ?? startDirection);
  const [parentId, setParentId] = useState(category?.parentId ?? null);
  const [icon, setIcon] = useState(category?.icon ?? defaults.icon);
  const [colorIndex, setColorIndex] = useState(category?.colorIndex ?? defaults.colorIndex);
  const [budgetBuffer, setBudgetBuffer] = useState(() =>
    row?.budget == null ? '' : minorToAmountBuffer(row.budget, minorDigits),
  );
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  const candidates = categoryParentCandidates(categories, direction, category?.id ?? null);
  const parent =
    parentId === null ? undefined : categories.find((candidate) => candidate.id === parentId);
  const look = categoryLook({ parentId, icon, colorIndex }, categories);
  const missingName = name.trim() === '';
  // Only a top-level expense category has its own budget (A4).
  const hasBudget = direction === 'expense' && parentId === null;

  const submit = () => {
    if (missingName) return;
    const amount =
      !hasBudget || budgetBuffer.trim() === ''
        ? null
        : amountBufferToMinor(budgetBuffer, minorDigits);
    let saved: Category;
    try {
      saved = saveCategoryForm(db, repos, {
        id: category?.id ?? null,
        name,
        direction,
        icon,
        colorIndex,
        parentId,
        budget: amount,
      });
    } catch {
      // The parent was archived, or the category itself, since the sheet opened.
      setFailed(true);
      return;
    }
    router.back();
    toast.show(
      category === null
        ? t('categories.createdToast', { name: saved.name })
        : t('transactions.changesSaved'),
    );
  };

  const preview = (
    <>
      <IconBox name={look.icon as IconName} colour={theme.categoryColor(look.colorIndex)} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text weight="medium" numberOfLines={1} color={missingName ? 'textFaint' : 'text'}>
          {missingName ? t(`categories.namePlaceholder_${direction}`) : name.trim()}
        </Text>
        <Text size="footnote" color="textMuted" numberOfLines={1}>
          {parent === undefined
            ? direction === 'expense'
              ? t('categories.expenses')
              : t('categories.income')
            : t('categories.inParent', { name: parent.name })}
        </Text>
      </View>
    </>
  );
  const tileStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    minHeight: theme.layout.minHitTarget,
    padding: theme.layout.cardPadding,
    borderRadius: theme.radii.card,
    borderWidth: 1,
    borderColor: theme.palette.border,
    backgroundColor: theme.palette.surface,
  };

  return (
    <SheetRoute
      title={
        category === null
          ? t('categories.newCategory')
          : category.parentId !== null
            ? t('categories.editSubcategory')
            : t('categories.editCategory')
      }
      cancelLabel={t('common.cancel')}
      submitLabel={category === null ? t('common.create') : t('common.save')}
      onCancel={() => router.back()}
      onSubmit={submit}
      submitDisabled={missingName}
      submitTestID="category-save"
    >
      {failed ? <ErrorNote message={t('common.retry')} /> : null}

      {parentId === null ? (
        // The preview is the control: a tap opens the colour and the icon (§6.19).
        <Pressable
          testID="category-appearance"
          accessibilityRole="button"
          accessibilityLabel={t('common.appearance')}
          onPress={() => setAppearanceOpen(true)}
          style={({ pressed }) => [tileStyle, { opacity: pressed ? 0.7 : 1 }]}
        >
          {preview}
          <Icon name="chevR" size={16} color={theme.palette.textFaint} />
        </Pressable>
      ) : (
        // D5: a subcategory shows its parent's look, and offers no picker.
        <View style={tileStyle}>{preview}</View>
      )}

      {category === null ? (
        <Segmented
          accessibilityLabel={t('categories.title')}
          options={[
            {
              value: 'expense',
              label: t('categories.expenses'),
              testID: 'category-direction-expense',
            },
            { value: 'income', label: t('categories.income'), testID: 'category-direction-income' },
          ]}
          value={direction}
          onChange={(next) => {
            setDirection(next);
            setParentId(null);
          }}
        />
      ) : null}

      <View style={{ gap: 6 }}>
        <TextField
          testID="category-name"
          label={t('categories.name')}
          placeholder={t(`categories.namePlaceholder_${direction}`)}
          value={name}
          onChangeText={(next) => {
            setName(next);
            setFailed(false);
          }}
          autoFocus={category === null}
        />
        {missingName ? (
          <Text size="figureNote" color="textMuted">
            {t('categories.missing_name')}
          </Text>
        ) : null}
      </View>

      {candidates.length === 0 ? null : (
        <FormField label={t('categories.inside')}>
          <ChipGroup
            options={[
              { value: NO_PARENT, label: t('categories.noParentMain') },
              ...candidates.map((candidate) => ({ value: candidate.id, label: candidate.name })),
            ]}
            selected={[parentId ?? NO_PARENT]}
            onToggle={(value) => setParentId(value === NO_PARENT ? null : value)}
          />
          {parent === undefined ? null : (
            <Text size="figureNote" color="textMuted">
              {t('categories.subcategoryLookHint', { name: parent.name })}
            </Text>
          )}
        </FormField>
      )}

      {hasBudget ? (
        <FormField label={t('categories.budgetOptional')}>
          <AmountInput
            testID="category-budget"
            buffer={budgetBuffer}
            onChange={setBudgetBuffer}
            currency={currency}
            locale={locale}
            label={t('categories.budgetOptional')}
            doneLabel={t('common.done')}
          />
          {budgetBuffer.trim() === '' ? (
            <Text size="figureNote" color="textMuted">
              {t('categories.budgetNone')}
            </Text>
          ) : null}
        </FormField>
      ) : null}

      {category === null || onArchived === undefined ? null : (
        <>
          <SecondaryButton
            testID="category-archive"
            label={t('categories.archive')}
            onPress={() => setArchiveOpen(true)}
          />
          <ArchiveCategoryConfirm
            visible={archiveOpen}
            category={category}
            categories={categories}
            // `row.uses` folds the children in (A3); the move takes only the category's own rows.
            uses={
              row === null ? 0 : row.uses - row.children.reduce((sum, each) => sum + each.uses, 0)
            }
            onCancel={() => setArchiveOpen(false)}
            onArchived={(undo) => {
              setArchiveOpen(false);
              onArchived(undo);
            }}
          />
        </>
      )}

      <AppearanceSheet
        visible={appearanceOpen}
        onClose={() => setAppearanceOpen(false)}
        colorIndex={colorIndex}
        icon={icon as IconName}
        groups={categoryIconGroups}
        searchable
        onChange={(next) => {
          setColorIndex(next.colorIndex);
          setIcon(next.icon);
        }}
      />
    </SheetRoute>
  );
}
