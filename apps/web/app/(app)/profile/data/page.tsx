import { formatCycleRange } from '@saldo/i18n';
import { readFrame } from '../../../../src/server/page/frame';
import { AppLink as Link } from '../../../../src/ui/AppLink';
import { Icon } from '../../../../src/ui/Icon';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { SettingsRow } from '../../../../src/ui/profile/SettingsRow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Dati (§11, §17.1.7, redesign 3.6 B12): the phone's exports as three files to save, and the CSV import.
 * Each export is a plain download link to a route handler, so the download needs no client code and the browser
 * names the file. «Scegli un file» opens `/profile/import` (plan 3.6e).
 * The restore, «Elimina tutti i dati» and the ZIP with the attachments' bytes stay on the phone, and the page says so.
 */
export default async function ProfileDataPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { t, locale, today, period } = await readFrame(searchParams);
  const save = (label: string, href: string) => (
    <a className={profileCss.action} href={href} download aria-label={label}>
      <Icon name="arrowDL" size={18} />
    </a>
  );
  return (
    <>
      <h1 className={profileCss.pageTitle}>{t('web.data.title')}</h1>
      <SettingsCard title={t('io.exportSection')}>
        <SettingsRow title={t('io.backupJson')} value={t('io.backupJsonHint')}>
          {save(t('io.backupJson'), '/api/export/backup')}
        </SettingsRow>
        <SettingsRow title={t('io.csvAll')} value={t('web.data.csvAllHint')}>
          {save(t('io.csvAll'), '/api/export/csv?range=all')}
        </SettingsRow>
        <SettingsRow
          title={t('io.csvPeriod')}
          value={t('web.data.csvPeriodHint', {
            range: formatCycleRange(period.range, locale, today),
          })}
        >
          {save(t('io.csvPeriod'), '/api/export/csv?range=period')}
        </SettingsRow>
      </SettingsCard>
      <SettingsCard title={t('io.importSection')}>
        <SettingsRow title={t('transactions.importCsv')} value={t('web.data.csvImportHint')}>
          {/* Plan 3.6e makes this page; it removes `prefetch={false}`. */}
          <Link className={profileCss.action} href="/profile/import" prefetch={false}>
            {t('web.data.chooseFile')}
          </Link>
        </SettingsRow>
      </SettingsCard>
      <p className={profileCss.note}>
        {t('web.data.phoneNote', { deleteAll: t('profile.deleteAllData') })}
      </p>
    </>
  );
}
