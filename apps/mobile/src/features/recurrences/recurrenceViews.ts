import type { Recurrence } from '@saldo/core';

/** The description, or the category's name when there is none, as a transaction row does. */
export function recurrenceTitle(
  recurrence: Recurrence,
  categoryName: (id: string | null) => string,
  transferLabel: string,
): string {
  const { template } = recurrence;
  if (template.description.length > 0) return template.description;
  return template.kind === 'transfer' ? transferLabel : categoryName(template.categoryId);
}
