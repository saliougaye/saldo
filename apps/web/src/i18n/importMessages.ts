import type { Messages } from '@saldo/i18n';

/** What the CSV import page reads (redesign 3.6e): namespaces, not the catalog. */
export type ImportMessages = Pick<Messages, 'csvImport' | 'common'> & {
  /** «Importa», the last step of the list. */
  io: Pick<Messages['io'], 'importSection'>;
  /** «Dati» of the crumb, the frame of a form, the error of a section. */
  web: Pick<Messages['web'], 'data' | 'form' | 'status'>;
};

export function importMessages(catalog: Messages): ImportMessages {
  return {
    csvImport: catalog.csvImport,
    common: catalog.common,
    io: { importSection: catalog.io.importSection },
    web: { data: catalog.web.data, form: catalog.web.form, status: catalog.web.status },
  };
}
