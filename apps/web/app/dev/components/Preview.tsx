// apps/web/app/dev/components/Preview.tsx
'use client';

import { useState } from 'react';
import { Button } from '../../../src/ui/Button';
import { ConfirmDialog } from '../../../src/ui/ConfirmDialog';
import { FigureAmount, FigureCard } from '../../../src/ui/FigureCard';
import { PageTitleBar } from '../../../src/ui/PageTitleBar';
import { PeriodPill } from '../../../src/ui/PeriodPill';
import { SplitLayout } from '../../../src/ui/SplitLayout';
import { ToastProvider, useToast } from '../../../src/ui/ToastProvider';
import { ChartsPreview } from './ChartsPreview';
import { ComposerPreview } from './ComposerPreview';
import { FormPreview } from './FormPreview';

/* Sample text only: this page is a development tool, not a screen, so its strings are not in i18n. */
function Content() {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  return (
    <main style={{ maxWidth: 1040, margin: '0 auto', padding: '0 16px' }}>
      <PageTitleBar
        title="Statistiche"
        period={
          <PeriodPill
            label="27 ott – 26 nov"
            previousHref="?p=prev"
            nextHref={null}
            previousLabel="Periodo precedente"
            nextLabel="Periodo successivo"
          />
        }
        meta="giorno 24 di 31"
        trailing={<span>Salvato.</span>}
      />
      <SplitLayout
        kind="figures"
        first={
          <div style={{ display: 'grid', gap: 12 }}>
            <FigureCard
              icon="arrowDL"
              label="Uscite finora"
              value={<FigureAmount minor={156699} currency="EUR" locale="it" />}
              lines={['+190 € rispetto al solito a oggi', 'Soprattutto Shopping +149 €']}
            />
            <FigureCard
              icon="arrowUR"
              tone="positive"
              label="Entrate"
              value={<FigureAmount minor={231000} currency="EUR" locale="it" />}
              lines={['1 entrata esclusa dai totali']}
            />
            <FigureCard
              icon="lock"
              tone="muted"
              label="Spese fisse"
              compact
              value={<span>46%</span>}
            />
          </div>
        }
        second={
          <div style={{ display: 'grid', gap: 12 }}>
            <Button onClick={() => setOpen(true)}>Archivia</Button>
            <Button
              variant="secondary"
              onClick={() =>
                toast.show({
                  message: '«Carta di credito» archiviato',
                  undo: { label: 'Annulla', onUndo: () => undefined },
                })
              }
            >
              Toast
            </Button>
            <ComposerPreview />
            <ChartsPreview />
            <FormPreview />
            <div style={{ height: 1400 }} />
          </div>
        }
      />
      <ConfirmDialog
        open={open}
        title="Archiviare «Carta di credito»?"
        body="Resta nel patrimonio e nelle transazioni passate; lo ritrovi in «Conti archiviati» e puoi ripristinarlo."
        confirmLabel="Archivia"
        cancelLabel="Annulla"
        busy={false}
        onConfirm={() => setOpen(false)}
        onOpenChange={setOpen}
      />
    </main>
  );
}

export function Preview() {
  return (
    <ToastProvider>
      <Content />
    </ToastProvider>
  );
}
