'use client';

import type { ImportMapping } from '@saldo/core';
import type { ReactNode } from 'react';
import { type LoadedImportFile, NO_CHOICES } from '../../src/features/import/importFile';
import type { FirstRunImportPreview } from '../../src/server/write/onboarding';
import { AmountField } from '../../src/ui/AmountField';
import kit from '../../src/ui/auth/authUi.module.css';
import { ColumnsStep } from '../(app)/profile/import/ColumnsStep';
import { FileStep } from '../(app)/profile/import/FileStep';
import type { ImportEnv } from '../(app)/profile/import/ImportView';
import { PreviewStep } from '../(app)/profile/import/PreviewStep';
import { StepList } from '../(app)/profile/import/StepList';
import { amountFieldParts } from './FirstRunSteps';

/** The inner wizard of the file step (3.7a A1): File, Colonne, Anteprima, as 3.6e. */
export type ImportStage = 'file' | 'columns' | 'preview';

/** «Il tuo export» (E13): the 3.6e pieces, with no row to match a value to (C5). */
export function ImportFileStep({
  env,
  heading,
  stage,
  file,
  mapping,
  preview,
  busy,
  onLoad,
  onError,
  onMapping,
  onChangeFile,
}: {
  env: ImportEnv;
  heading: ReactNode;
  stage: ImportStage;
  file: LoadedImportFile | null;
  mapping: ImportMapping | null;
  preview: FirstRunImportPreview | null;
  busy: boolean;
  onLoad: (name: string, text: string) => void;
  onError: (reason: string) => void;
  onMapping: (mapping: ImportMapping) => void;
  onChangeFile: () => void;
}) {
  let body: ReactNode;
  if (stage === 'file' || file === null || mapping === null) {
    body = <FileStep env={env} file={file} onLoad={onLoad} onError={onError} />;
  } else if (stage === 'columns' || preview === null) {
    body = (
      <ColumnsStep
        env={env}
        file={file}
        mapping={mapping}
        accounts={[]}
        onMapping={onMapping}
        onChangeFile={onChangeFile}
      />
    );
  } else {
    body = (
      <PreviewStep env={env} preview={preview} choices={NO_CHOICES} busy={busy} values={false} />
    );
  }
  return (
    <>
      {heading}
      <StepList env={env} current={stage} />
      {body}
    </>
  );
}

/** «Quanto c’è adesso?» (C3): one field for each new account, filled with what its history adds up to. */
export function BalancesStep({
  env,
  heading,
  rows,
  balances,
  onBalance,
}: {
  env: ImportEnv;
  heading: ReactNode;
  rows: FirstRunImportPreview['balances'];
  balances: Readonly<Record<string, string>>;
  onBalance: (name: string, buffer: string) => void;
}) {
  const parts = amountFieldParts(env.currency, env.locale);
  return (
    <>
      {heading}
      <div className={kit.fields}>
        {rows.map((row) => (
          <AmountField
            key={row.name}
            size="body"
            allowNegative
            sign=""
            label={row.name}
            buffer={balances[row.name] ?? ''}
            onChange={(buffer) => onBalance(row.name, buffer)}
            {...parts}
          />
        ))}
      </div>
    </>
  );
}
