/**
 * ⌘↵ on the Mac, Ctrl+↵ elsewhere: a form's «save», from any of its fields. A field that gives Enter a
 * meaning of its own (a suggestion to pick, a tag to create) keeps only the plain Enter, so this one
 * reaches the form.
 */
export function isSubmitShortcut(event: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
}): boolean {
  return event.key === 'Enter' && (event.metaKey || event.ctrlKey);
}
