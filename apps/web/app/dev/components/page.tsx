// apps/web/app/dev/components/page.tsx
import { notFound } from 'next/navigation';
import { Preview } from './Preview';

/** A development-only page that shows the redesign v2 base pieces. It is never served in production. */
export default function ComponentsPreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <Preview />;
}
