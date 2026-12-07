import { formatCycleRange } from '@saldo/i18n';
import { readFrame } from '../../../../src/server/page/frame';
import { AppLink as Link } from '../../../../src/ui/AppLink';
import { Icon } from '../../../../src/ui/Icon';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { SettingsRow } from '../../../../src/ui/profile/SettingsRow';
import { VisuallyHidden } from '../../../../src/ui/VisuallyHidden';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Dati (§11, §17.1.7, redesign 3.6 B12): the phone's exports as three files to save (backup, the period,
 * everything: the mockup's order), and the CSV import.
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
  // «⤓ Scarica» names the row too, for a screen reader that lists the links.
  const save = (label: string, href: string) => (
    <a className={profileCss.action} href={href} download>
      <Icon name="download" size={15} />
      {t('web.data.download')}
      <VisuallyHidden> {label}</VisuallyHidden>
    </a>
  );
  return (
    <>
      <SettingsCard title={t('io.exportSection')}>
        <SettingsRow title={t('io.backupJson')} hint={t('io.backupJsonHint')}>
          {save(t('io.backupJson'), '/api/export/backup')}
        </SettingsRow>
        <SettingsRow
          title={t('io.csvPeriod')}
          hint={t('web.data.csvPeriodHint', {
            range: formatCycleRange(period.range, locale, today),
          })}
        >
          {save(t('io.csvPeriod'), '/api/export/csv?range=period')}
        </SettingsRow>
        <SettingsRow title={t('io.csvAll')} hint={t('web.data.csvAllHint')}>
          {save(t('io.csvAll'), '/api/export/csv?range=all')}
        </SettingsRow>
      </SettingsCard>
      <SettingsCard title={t('io.importSection')}>
        <SettingsRow title={t('transactions.importCsv')} hint={t('web.data.csvImportHint')}>
          <Link className={profileCss.action} href="/profile/import">
            <Icon name="upload" size={15} />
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
