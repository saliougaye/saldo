import type {
  ImportedKind,
  ImportFileValue,
  ImportFileValues,
  ImportMatchCandidates,
  ImportMatchTarget,
  ImportValueMatches as Matches,
} from '@saldo/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card } from '../../components/Card';
import { ListRow } from '../../components/ListRow';
import { SectionLabel } from '../../components/SectionLabel';
import { Sheet } from '../../components/Sheet';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

export interface ImportValueMatchesProps {
  values: ImportFileValues;
  candidates: ImportMatchCandidates;
  matches: Matches;
  onChange: (matches: Matches) => void;
}

/** Which list a value belongs to: the accounts, or the categories of one direction. */
type Group = { kind: 'account' } | { kind: 'category'; direction: ImportedKind };

interface Editing {
  group: Group;
  value: ImportFileValue;
}

/**
 * «Valori nel file» (redesign 3.6, D15): each account and category that the file names, and where it goes: an
 * existing row or «Crea nuovo». A value without a choice keeps the automatic match of core `importFileValues`. The
 * plan reads the choices (`ImportValueMatches`); tags stay automatic.
 */
export function ImportValueMatches({
  values,
  candidates,
  matches,
  onChange,
}: ImportValueMatchesProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [editing, setEditing] = useState<Editing | null>(null);

  const mapOf = (group: Group): ReadonlyMap<string, ImportMatchTarget> =>
    group.kind === 'account' ? matches.accounts : matches.categories[group.direction];
  const candidatesOf = (group: Group): readonly { id: string; name: string }[] =>
    group.kind === 'account' ? candidates.accounts : candidates.categories[group.direction];
  const createLabel = (group: Group) =>
    t(group.kind === 'account' ? 'csvImport.createNewAccount' : 'csvImport.createNewCategory');

  /** The choice of the user, else the automatic one: the matched row, or a new one. */
  const chosen = (group: Group, value: ImportFileValue): ImportMatchTarget =>
    mapOf(group).get(value.key) ??
    (value.match === null ? { kind: 'new' } : { kind: 'existing', id: value.match });

  const targetLabel = (group: Group, value: ImportFileValue): string => {
    const target = chosen(group, value);
    if (target.kind === 'new') return createLabel(group);
    // An automatic match can be an archived row, which is not a candidate: it keeps the file's name.
    return candidatesOf(group).find((row) => row.id === target.id)?.name ?? value.name;
  };

  const pick = (target: ImportMatchTarget) => {
    if (editing === null) return;
    const { group, value } = editing;
    const next = new Map(mapOf(group));
    next.set(value.key, target);
    onChange(
      group.kind === 'account'
        ? { ...matches, accounts: next }
        : { ...matches, categories: { ...matches.categories, [group.direction]: next } },
    );
    setEditing(null);
  };

  const section = (label: string, list: readonly Editing[]) =>
    list.length === 0 ? null : (
      <View style={{ gap: 6 }}>
        <Text size="footnote" color="textMuted">
          {label}
        </Text>
        <Card padded={false}>
          <View style={{ paddingHorizontal: theme.layout.cardPadding }}>
            {list.map(({ group, value }) => (
              <ListRow
                key={`${group.kind === 'account' ? 'account' : group.direction}:${value.key}`}
                testID={`import-value-${group.kind === 'account' ? 'account' : group.direction}-${value.key}`}
                title={value.name}
                subtitle={t('tags.uses', { count: value.rows })}
                trailing={
                  <Text size="footnote" color="textMuted" numberOfLines={1}>
                    {targetLabel(group, value)}
                  </Text>
                }
                chevron
                onPress={() => setEditing({ group, value })}
              />
            ))}
          </View>
        </Card>
      </View>
    );

  const of = (group: Group, list: readonly ImportFileValue[]): Editing[] =>
    list.map((value) => ({ group, value }));
  // Expense first, then income: one card, as the file names them.
  const categories = [
    ...of({ kind: 'category', direction: 'expense' }, values.categories.expense),
    ...of({ kind: 'category', direction: 'income' }, values.categories.income),
  ];
  const accounts = of({ kind: 'account' }, values.accounts);
  const current = editing === null ? null : chosen(editing.group, editing.value);
  const check = <Icon name="check" size={16} color={theme.palette.text} />;

  return (
    <>
      <SectionLabel>{t('csvImport.fileValues')}</SectionLabel>
      {section(t('csvImport.fileCategories'), categories)}
      {section(t('csvImport.fileAccounts'), accounts)}

      <Sheet
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === null ? '' : editing.value.name}
        tall
      >
        {editing === null ? null : (
          <>
            <ListRow
              title={createLabel(editing.group)}
              selected={current?.kind === 'new'}
              trailing={current?.kind === 'new' ? check : undefined}
              onPress={() => pick({ kind: 'new' })}
            />
            {candidatesOf(editing.group).map((row) => {
              const on = current?.kind === 'existing' && current.id === row.id;
              return (
                <ListRow
                  key={row.id}
                  title={row.name}
                  selected={on}
                  trailing={on ? check : undefined}
                  onPress={() => pick({ kind: 'existing', id: row.id })}
                />
              );
            })}
          </>
        )}
      </Sheet>
    </>
  );
}
