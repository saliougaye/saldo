import { PICKABLE_SEED_CATEGORIES } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChipGroup } from '../../src/components/form';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29: the 12 categories of §4.2 as the mockup's chips, all selected at first (redesign 3.7, E11, D7). The
 * permissions step comes next on the phone, so this button reads «Continua».
 */
export default function CategoriesStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('categories');
  const [selected, setSelected] = useState<string[]>(draft.selectedCategoryKeys);

  const toggle = (key: string) =>
    setSelected((current) =>
      current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
    );

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-categories-continue"
          label={step.actionLabel}
          onPress={() => {
            setDraft({ selectedCategoryKeys: selected });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.categoriesTitle')}
        body={t('onboarding.categoriesBody')}
      />
      <StepChunk>
        <ChipGroup
          options={PICKABLE_SEED_CATEGORIES.map((category) => ({
            value: category.nameKey,
            label: t(`seed.${category.nameKey}`),
            icon: category.icon as IconName,
            colour: theme.categoryColor(category.colorIndex),
          }))}
          selected={selected}
          onToggle={toggle}
        />
      </StepChunk>
      <StepChunk index={CHUNK.content + 1}>
        <Text size="footnote" color="textFaint" style={{ marginTop: 12 }}>
          {t('onboarding.categoriesSelected', { count: selected.length })}
        </Text>
      </StepChunk>
    </Screen>
  );
}
