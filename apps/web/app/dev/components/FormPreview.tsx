// apps/web/app/dev/components/FormPreview.tsx
'use client';

import { useState } from 'react';
import { AccountRadioList } from '../../../src/ui/form/AccountRadioList';
import { AppearancePicker } from '../../../src/ui/form/AppearancePicker';
import { CategoryGrid } from '../../../src/ui/form/CategoryGrid';
import { ChipGroup } from '../../../src/ui/form/ChipGroup';
import { ChoiceTiles } from '../../../src/ui/form/ChoiceTiles';
import { DayStepper } from '../../../src/ui/form/DayStepper';
import { Field, TextInput } from '../../../src/ui/form/Field';
import { FormFrame } from '../../../src/ui/form/FormFrame';
import { LiveSummary } from '../../../src/ui/form/LiveSummary';
import { SwitchRow } from '../../../src/ui/form/SwitchRow';
import { TypeChip } from '../../../src/ui/form/TypeChip';

/* Sample text only: a development tool, not a screen, so its strings are not in i18n. */
const SEG = (index: number) => `var(--color-segments-${index})`;

export function FormPreview() {
  const [close, setClose] = useState(30);
  const [charge, setCharge] = useState(15);
  const [paidFrom, setPaidFrom] = useState<'main' | 'cash'>('main');
  const [spendable, setSpendable] = useState(true);
  const [colour, setColour] = useState<'c0' | 'c1' | 'c2' | 'c3'>('c1');
  const [icon, setIcon] = useState<'landmark' | 'card' | 'wallet'>('card');
  const [category, setCategory] = useState<string | null>('spesa');
  const [kind, setKind] = useState<'month' | 'cycle' | 'week'>('cycle');
  const [account, setAccount] = useState<string | null>('deposit');
  return (
    <FormFrame
      title="Nuovo conto"
      submitLabel="Crea"
      onSubmit={() => undefined}
      onCancel={() => undefined}
      onBack={() => undefined}
      strings={{
        close: 'Chiudi',
        back: 'Indietro',
        cancel: 'Annulla',
        escHint: 'Esc per chiudere',
      }}
    >
      <TypeChip
        icon="card"
        colour={SEG(1)}
        label="Carta di credito"
        changeLabel="Cambia"
        onChange={() => undefined}
      />
      <Field label="Nome">{(id) => <TextInput id={id} placeholder="Carta di credito" />}</Field>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Field label="Chiude il">
          {() => (
            <DayStepper
              value={close}
              onChange={setClose}
              decreaseLabel="Giorno prima"
              increaseLabel="Giorno dopo"
            />
          )}
        </Field>
        <Field label="Addebito il">
          {() => (
            <DayStepper
              value={charge}
              onChange={setCharge}
              decreaseLabel="Giorno prima"
              increaseLabel="Giorno dopo"
            />
          )}
        </Field>
        <Field label="Addebitata su">
          {() => (
            <ChipGroup
              label="Addebitata su"
              options={[
                { value: 'main', label: 'Conto principale' },
                { value: 'cash', label: 'Contanti' },
              ]}
              selected={[paidFrom]}
              onToggle={setPaidFrom}
            />
          )}
        </Field>
      </div>
      <SwitchRow
        title="Includi nel totale spendibile"
        hint="I conti esclusi restano nel patrimonio complessivo."
        checked={spendable}
        onChange={setSpendable}
      />
      <Field label="Colore e icona">
        {() => (
          <AppearancePicker
            colours={[0, 1, 2, 3].map((index) => ({
              value: `c${index}` as 'c0' | 'c1' | 'c2' | 'c3',
              css: SEG(index),
            }))}
            colour={colour}
            onColour={setColour}
            icons={['landmark', 'card', 'wallet']}
            icon={icon}
            onIcon={setIcon}
            colourLabel="Colore"
            iconLabel="Icona"
            nameOf={(value) => value}
          />
        )}
      </Field>
      <Field label="Categoria">
        {() => (
          <CategoryGrid
            label="Categoria"
            categories={[
              { id: 'spesa', name: 'Spesa', icon: 'cart', colour: SEG(0) },
              { id: 'ristoranti', name: 'Ristoranti', icon: 'utensils', colour: SEG(1) },
              { id: 'trasporti', name: 'Trasporti', icon: 'car', colour: SEG(2), disabled: true },
              { id: 'casa', name: 'Casa', icon: 'house', colour: SEG(3) },
              { id: 'shopping', name: 'Shopping', icon: 'bag', colour: SEG(4) },
            ]}
            selected={category}
            onSelect={setCategory}
          />
        )}
      </Field>
      <ChoiceTiles
        label="Tipo di periodo"
        columns={3}
        tiles={[
          { value: 'month', title: 'Mese solare', note: 'Dal 1° alla fine del mese' },
          { value: 'cycle', title: 'Ciclo di paga', note: 'Dal giorno dello stipendio' },
          { value: 'week', title: 'Settimana', note: 'Da lunedì a domenica' },
        ]}
        selected={kind}
        onSelect={setKind}
      />
      <AccountRadioList
        label="In quale conto"
        accounts={[
          {
            id: 'main',
            name: 'Conto principale',
            note: '2570 € liberi',
            icon: 'landmark',
            colour: SEG(0),
          },
          {
            id: 'deposit',
            name: 'Conto deposito',
            note: '5000 € liberi',
            icon: 'wallet',
            colour: SEG(2),
          },
        ]}
        selected={account}
        onSelect={setAccount}
      />
      <LiveSummary>
        Totale spendibile: <b>1863,46 €</b> → <b>1863,46 €</b>
      </LiveSummary>
    </FormFrame>
  );
}
