import type { Messages } from '@saldo/i18n';

/**
 * What the Admin islands read (redesign 3.6d): the `admin` namespace, the common words, and the few `web` lines
 * that the pages share with other pages (the section error, the form hints, the copy button of MCP).
 */
export type AdminMessages = Pick<Messages, 'common' | 'admin'> & {
  web: Pick<Messages['web'], 'status' | 'form' | 'connectors'>;
};

export function adminMessages(catalog: Messages): AdminMessages {
  return {
    common: catalog.common,
    admin: catalog.admin,
    web: {
      status: catalog.web.status,
      form: catalog.web.form,
      connectors: catalog.web.connectors,
    },
  };
}
