'use client';

import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { Component, type ReactNode, Suspense } from 'react';
import styles from './AsyncSection.module.css';

interface BoundaryProps {
  onReset: () => void;
  fallback: (retry: () => void) => ReactNode;
  children: ReactNode;
}

class SectionBoundary extends Component<BoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  retry = () => {
    this.props.onReset();
    this.setState({ failed: false });
  };

  override render() {
    return this.state.failed ? this.props.fallback(this.retry) : this.props.children;
  }
}

export interface AsyncSectionStrings {
  sectionError: string;
  retry: string;
}

/**
 * Spec §04 and §06: one section of a page. Its island reads with `useSuspenseQuery`, so the
 * skeleton shows only while the cache has no data for it: a section the user already saw renders
 * its data at once and refreshes behind it. A failure stays inside the section, with «Try again».
 */
export function AsyncSection({
  skeleton,
  strings,
  children,
}: {
  /** The real shape of the content (spec §04), not a generic block. */
  skeleton: ReactNode;
  strings: AsyncSectionStrings;
  children: ReactNode;
}) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <SectionBoundary
          onReset={reset}
          fallback={(retry) => (
            <div className={styles.error} role="alert">
              <span>{strings.sectionError}</span>
              <button type="button" className={styles.retry} onClick={retry}>
                {strings.retry}
              </button>
            </div>
          )}
        >
          <Suspense fallback={skeleton}>{children}</Suspense>
        </SectionBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
