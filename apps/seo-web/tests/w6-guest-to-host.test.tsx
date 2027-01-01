// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createTranslator } from '@rsvp/i18n/server';
import { libraryDefault, renderMessage, whatsappLink } from '@rsvp/forms/whatsapp';
import { ClosedView, HostContactLines, RestrictedView } from '../components/rsvp/rsvp-status';

/**
 * W6-5 on the public RSVP page (seo-web): next to the host's phone, «Escribir por WhatsApp» with DOne's GUEST_TO_HOST greeting in the
 * guest's language (es-BO, en-US, pt-BR) and the celebration's title. A plain link to wa.me in a new tab, without a referrer: the page's
 * address can carry the guest's personal credential (PF-1). Only when the hosts published a phone (with consent: `readContent`).
 */
const cover = { heading: 'Ana y Luis' } as never;
const contact = { email: 'anayluis@example.com', phone: '+59171234567' };
const link = (html: string): HTMLAnchorElement => { const host = document.createElement('div'); host.innerHTML = html; return host.querySelector('[data-testid="host-contact-whatsapp"]') as HTMLAnchorElement; };

describe('W6-5 · the guest writes to the host on WhatsApp (seo-web)', () => {
  it.each(['es-BO', 'en-US', 'pt-BR'] as const)('%s: DOne\'s greeting in the guest\'s language, to the published number, in a new tab without referrer', (locale) => {
    const t = createTranslator(locale);
    const anchor = link(renderToStaticMarkup(<ClosedView info={{}} state={null} cover={cover} hosts={['Ana', 'Luis']} contact={contact} locale={locale} t={t} />));
    const text = renderMessage(libraryDefault('GUEST_TO_HOST').text[locale], { celebracion: 'Ana y Luis' }, 'GUEST_TO_HOST');
    expect(anchor.getAttribute('href')).toBe(whatsappLink({ phone: '+59171234567', text }));
    expect(anchor.getAttribute('target')).toBe('_blank');
    expect(anchor.getAttribute('rel')).toBe('noopener noreferrer');
    expect(anchor.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(anchor.textContent).toBe(t('hostMessages.guestToHost.action'));
    expect(anchor.getAttribute('aria-label')).toBe(t('hostMessages.guestToHost.actionFor', { hosts: new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(['Ana', 'Luis']) }));
  });

  it('pt-BR is Portuguese', () => {
    const anchor = link(renderToStaticMarkup(<RestrictedView cover={cover} hosts={[]} contact={contact} locale="pt-BR" t={createTranslator('pt-BR')} />));
    expect(anchor.textContent).toBe('Escrever pelo WhatsApp');
    expect(decodeURIComponent(anchor.getAttribute('href') ?? '')).toContain('Olá, estou escrevendo sobre o convite (Ana y Luis).');
  });

  it('negative: no published phone, or one WhatsApp cannot open (no country code), shows no WhatsApp link; the tel: line stays as it was', () => {
    const t = createTranslator('es-BO');
    expect(link(renderToStaticMarkup(<HostContactLines contact={{ email: 'a@b.co' }} hosts={[]} locale="es-BO" t={t} title="Ana y Luis" />))).toBeNull();
    const html = renderToStaticMarkup(<HostContactLines contact={{ phone: '71234567' }} hosts={[]} locale="es-BO" t={t} title="Ana y Luis" />);
    expect(link(html)).toBeNull();
    expect(html).toContain('href="tel:71234567"');
    expect(link(renderToStaticMarkup(<HostContactLines contact={undefined} hosts={['Ana']} locale="es-BO" t={t} title="Ana y Luis" />))).toBeNull();
  });
});
