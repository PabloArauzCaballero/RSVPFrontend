// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createTranslator } from '@rsvp/i18n/server';
import type { RsvpState } from '@rsvp/query-hooks';
import { timeZoneName } from '@rsvp/i18n/format';
import { ClosedView, DeadlineLine } from '../components/rsvp/rsvp-status';

/** V25 · «(hora de America/La_Paz)» on the public RSVP page: the zone reads as people say it, in the three guest languages. */
const state = { status: 'PENDING', requestedCompanions: 0, deadline: '2026-12-20T03:59:00Z', timeZone: 'America/La_Paz' } as unknown as RsvpState;
const cover = { heading: 'Ana y Luis' } as never;

describe('V25 · the deadline names the zone, never the IANA id', () => {
  it('open deadline in es-BO, en-US and pt-BR', () => {
    const cases = [['es-BO', '(hora de Bolivia).'], ['en-US', '(Bolivia Time).'], ['pt-BR', '(Horário da Bolívia).']] as const;
    for (const [locale, zone] of cases) {
      const html = renderToStaticMarkup(<DeadlineLine state={state} locale={locale} t={createTranslator(locale)} />);
      expect(html).toContain(zone);
      expect(html).not.toContain('America/La_Paz');
    }
  });
  it('closed answers too', () => {
    const html = renderToStaticMarkup(<ClosedView info={{ deadline: state.deadline as string, timeZone: 'America/La_Paz' }} state={null} cover={cover} hosts={[]} locale="es-BO" t={createTranslator('es-BO')} />);
    expect(html).toContain('(hora de Bolivia).');
    expect(html).not.toContain('America/La_Paz');
  });
  it('an unknown zone falls back to its id instead of failing', () => {
    expect(timeZoneName('Not/AZone', 'es-BO')).toBe('Not/AZone');
  });
});
