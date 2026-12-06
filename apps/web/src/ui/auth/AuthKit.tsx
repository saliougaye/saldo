import type { StepPosition } from '@saldo/core';
import type { Translate } from '@saldo/i18n/translate';
import type { Ref } from 'react';
import { type AuthMessage, CANCELLED_MESSAGE } from '../../features/auth/authErrors';
import { Icon } from '../Icon';
import kit from './authUi.module.css';

function dotClass(step: number, current: number): string | undefined {
  if (step < current) return `${kit.dot} ${kit.dotDone}`;
  if (step === current) return `${kit.dot} ${kit.dotOn}`;
  return kit.dot;
}

/**
 * The dots of a step flow (mockup `.xdots`): done, current, still to come. One image for a screen reader, named
 * «Passo n di N» (B11). `position` comes from core (`registerStepPosition`, `firstRunStepPosition`).
 */
export function StepDots({ position, label }: { position: StepPosition; label: string }) {
  return (
    <div className={kit.dots} role="img" aria-label={label}>
      {Array.from({ length: position.total }, (_, index) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: positional by nature
          key={`dot-${index}`}
          className={dotClass(index + 1, position.current)}
        />
      ))}
    </div>
  );
}

/** «Indietro» in the row above the question (mockup `.xback`). */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={kit.back} onClick={onClick}>
      <Icon name="chevL" size={16} />
      {label}
    </button>
  );
}

/** «Torna ad Accedi» under a form (mockup `.lnk.xl`). */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <a className={kit.backLink} href={href}>
      <Icon name="chevL" size={14} />
      {label}
    </a>
  );
}

/** What the passkey button becomes while the browser prompt is open (mockup `.xpk`). */
export function PasskeyWait({ title, body }: { title: string; body: string }) {
  return (
    <div className={kit.wait} role="status">
      <Icon name="key" size={22} className={kit.waitIcon} />
      <b>{title}</b>
      <span>{body}</span>
    </div>
  );
}

/**
 * An error on its step (E18, B4, mockup `.xerr`). `tabIndex={-1}`: the page moves the focus here when it shows, and
 * `role="alert"` reads it out.
 */
export function InlineError({
  title,
  body,
  ref,
}: {
  title?: string;
  body: string;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} className={kit.error} role="alert" tabIndex={-1}>
      {title === undefined ? null : <b>{title}</b>}
      <span>{body}</span>
    </div>
  );
}

/** An `AuthMessage` of `describeAuthError` as an inline error. A closed prompt is one sentence (B4). */
export function AuthErrorLine({
  message,
  t,
  ref,
}: {
  message: AuthMessage;
  t: Translate;
  ref?: Ref<HTMLDivElement>;
}) {
  const closed = message.titleKey === CANCELLED_MESSAGE.titleKey;
  return (
    <InlineError
      ref={ref}
      title={closed ? undefined : t(message.titleKey)}
      body={t(message.bodyKey)}
    />
  );
}

/** «Account per {name} · {email}» on the passkey step (mockup `.xacc`; no icon, B12). */
export function AccountLine({ text }: { text: string }) {
  return <p className={kit.account}>{text}</p>;
}
