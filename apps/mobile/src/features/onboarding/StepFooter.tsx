import { type ButtonProps, PrimaryButton } from '../../components/Button';
import { useAmountKeypad } from '../../components/keypad/AmountKeypadProvider';

/**
 * The big button at the bottom of an onboarding step (§6.29, redesign 3.7). «Indietro» is on top now
 * ({@link StepHeader}), where the mockup's phone frame draws it (D1).
 *
 * On the steps that own an amount keypad the pad's tall key *is* the primary action (§5.1), so the button steps
 * aside while the pad is up rather than offering the same thing twice.
 */
export function StepFooter(props: ButtonProps) {
  const { session } = useAmountKeypad();
  if (session !== null) return null;
  return <PrimaryButton {...props} />;
}
