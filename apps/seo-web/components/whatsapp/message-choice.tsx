'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import type { ApiClient } from '@rsvp/api-client';
import { createTranslator, type GuestLocale } from '@rsvp/i18n/server';
import { renderMessage, WHATSAPP_TEXT_MAX } from '@rsvp/forms/whatsapp';
import type { PublicCelebrationView } from '@rsvp/celebration-theme/model';
import {
  contactChoices, inboundPreviewValues, MARKETPLACE_ORIGIN_KEY, messageLocaleOf, parseMarketplaceOrigin, templateParam, useCelebrationBySlug, useContactTemplates, type MarketplaceOrigin,
  type ContactChoice, type ContactProviderRef, type ContactTemplates, type InboundPreviewInput
} from '@rsvp/query-hooks';
import { PartnerLink, type PartnerRedirectOptions } from '@rsvp/ui-web';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createGuestClient } from '../../lib/guest-client';
import './message-choice.css';

/**
 * W5-1 and W5-3 · «Escribir por WhatsApp» on the public site (plan WhatsApp 04-12 §2.6, §2.7 and §2.10, flow a). seo-web cannot import `packages/ui`,
 * so this is the site's twin of the app's `MessagePicker`, with the same interaction:
 * - a disclosure (`<details>`), so without JavaScript it opens and its link reaches `/r` with the provider's default message (progressive enhancement);
 * - a radio group with the default checked and labelled «Por defecto»: the provider's messages first, then «De DOne»;
 * - the final text, rendered by the shared core (`renderMessage`, parity-tested against the backend) with the same public values `/r` fills in,
 *   in a polite live region, with the n/1000 counter (announced every 100 characters);
 * - «Abrir WhatsApp», a `PartnerLink` to `/r/{listingId}` with `template` (never a `wa.me`: the lead is counted and the number never reaches the
 *   page), described as leaving DOne; and «Copiar mensaje», because the site cannot tell whether WhatsApp opened (PF-2: opening is not sending).
 * Colours are DOne's tokens; the word «WhatsApp» is always written, no brand icon or green.
 */
export interface MessageChoiceProps {
  readonly locale: GuestLocale;
  /** Where the provider's templates are read (`GET /providers/{slug}/contact-templates`): its slug, or (gifts) its id. */
  readonly provider: ContactProviderRef;
  /** The offer the visitor writes about; absent with `link.messageCase` PROVIDER_INBOUND_GENERAL (the microsite). */
  readonly listingId?: string | undefined;
  /** The facts /r writes into the message: the provider's name (empty when only its id is known), the offer, the celebration. */
  readonly preview: Omit<InboundPreviewInput, 'locale'>;
  /** The link to `/r` (every field but `template`, which follows the choice). */
  readonly link: { readonly listingId: string } & PartnerRedirectOptions;
  /** The summary's words («Escribir por WhatsApp», «Pedir por WhatsApp»). */
  readonly label: string;
  /** What the preview cannot show (a gift's version, which only /r knows). */
  readonly previewNote?: string | undefined;
  /** Called when the visitor follows the link (gifts record the attempt for «¿Lo compraste?»). */
  readonly onFollow?: () => void;
  readonly testId?: string;
}

/**
 * The disclosure inside a page that already has a QueryClient (the gift list). The templates are read only once the visitor opens it (one request
 * per provider and offer, cached), so a long list costs nothing until a button is used. Before they arrive, if they cannot be read, or without
 * JavaScript, the link still opens /r with the provider's default message: never a dead end.
 */
export function MessageChoice({ client, provider, listingId, ...props }: MessageChoiceProps & { readonly client: ApiClient }) {
  const t = useMemo(() => createTranslator(props.locale), [props.locale]);
  const [opened, setOpened] = useState(false);
  const general = props.link.messageCase === 'PROVIDER_INBOUND_GENERAL';
  const query = useContactTemplates(client, provider, { listingId: general ? undefined : listingId, messageCase: general ? 'PROVIDER_INBOUND_GENERAL' : undefined, locale: messageLocaleOf(props.locale) }, opened);
  const testId = props.testId ?? 'wa-choice';
  const loaded = useMemo(() => (query.data ? contactChoices(query.data, t('partner.contactMessage.providerDefault')) : undefined), [query.data, t]);
  const providerName = props.preview.providerName || query.providerName || '';
  return (
    <details className="wa-choice" data-testid={testId} onToggle={(event) => { if ((event.currentTarget as HTMLDetailsElement).open) setOpened(true); }}>
      <summary className="rsvp-button rsvp-button--secondary" data-testid={`${testId}-open`}>{props.label}</summary>
      {query.data && loaded ? (
        <ChoicePanel t={t} locale={props.locale} templates={query.data} choices={loaded.choices} defaultRef={loaded.defaultRef} preview={{ ...props.preview, providerName }} link={props.link} previewNote={props.previewNote} onFollow={props.onFollow} testId={testId} />
      ) : (
        <div className="wa-choice__panel">
          {query.isError ? <p className="wa-choice__error" role="alert" data-testid={`${testId}-error`}>{t('whatsapp.picker.error')}</p> : null}
          {opened && !query.isError ? <p className="wa-choice__hint" role="status" data-testid={`${testId}-loading`}>{t('whatsapp.picker.loading')}</p> : null}
          <div className="wa-choice__actions">
            {query.isError ? <button type="button" className="rsvp-button rsvp-button--secondary" onClick={() => { void query.refetch(); }} data-testid={`${testId}-retry`}>{t('whatsapp.picker.retry')}</button> : null}
            <PartnerLink {...props.link} disclaimer={false} className="rsvp-button" onFollow={props.onFollow} hint={t('whatsapp.open.hint')}>{t('whatsapp.open.action')}</PartnerLink>
          </div>
        </div>
      )}
    </details>
  );
}

/**
 * The same disclosure on a server-rendered page (the microsite, an offer): its own QueryClient and the browser's anonymous client.
 * When this tab came from a celebration's marketplace tab (`OriginLinks`), the link says so (`CELEBRATION_SITE`, the celebration's id and public
 * slug, so /r names it) and the preview shows the same celebration facts; React owns this link's `href`, so `OriginLinks` cannot rewrite it.
 */
export function WhatsappContact(props: MessageChoiceProps) {
  const [queries] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } } }));
  const client = useMemo(() => createGuestClient(), []);
  const [origin, setOrigin] = useState<MarketplaceOrigin | undefined>(undefined);
  useEffect(() => {
    try { setOrigin(parseMarketplaceOrigin(window.sessionStorage.getItem(MARKETPLACE_ORIGIN_KEY), Date.now())); } catch { /* storage blocked: no origin, the public link stays */ }
  }, []);
  return <QueryClientProvider client={queries}><FromOrigin {...props} client={client} origin={origin} /></QueryClientProvider>;
}

function FromOrigin({ origin, ...props }: MessageChoiceProps & { readonly client: ApiClient; readonly origin: MarketplaceOrigin | undefined }) {
  const page = useCelebrationBySlug<PublicCelebrationView>(props.client, origin?.slug ?? '').data;
  if (!origin) return <MessageChoice {...props} />;
  const link = { ...props.link, surface: 'CELEBRATION_SITE' as const, celebrationId: origin.celebrationId, ...(origin.slug ? { celebrationSlug: origin.slug } : {}), ...(origin.eventType ? { eventType: origin.eventType } : {}) };
  const celebration = page ? { title: textOf(page.content?.['title']), eventDate: textOf(page.content?.['eventDate']), timeZone: page.timeZone } : undefined;
  return <MessageChoice {...props} link={link} preview={{ ...props.preview, celebration }} />;
}

/** A text of the public celebration content, when it is one. */
const textOf = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value : undefined);

type Translate = ReturnType<typeof createTranslator>;

function ChoicePanel({ t, locale, templates, choices, defaultRef, preview, link, previewNote, onFollow, testId }: {
  readonly t: Translate; readonly locale: GuestLocale; readonly templates: ContactTemplates; readonly choices: readonly ContactChoice[]; readonly defaultRef: string;
  readonly preview: Omit<InboundPreviewInput, 'locale'>; readonly link: { readonly listingId: string } & PartnerRedirectOptions; readonly previewNote: string | undefined; readonly onFollow: (() => void) | undefined; readonly testId: string;
}) {
  const id = useId();
  const [ref, setRef] = useState(defaultRef);
  const [copied, setCopied] = useState<'' | 'done' | 'failed'>('');
  // «Copiar mensaje» needs the clipboard, which only exists once the page runs scripts: without them the text is still selectable.
  const [scripted, setScripted] = useState(false);
  useEffect(() => { setScripted(true); }, []);
  useEffect(() => { setRef(defaultRef); }, [defaultRef]);
  const messageLocale = messageLocaleOf(locale);
  const selected = choices.find((choice) => choice.ref === ref) ?? choices[0];
  const text = selected ? renderMessage(selected.text, inboundPreviewValues(templates.messageCase, { ...preview, locale: messageLocale }), templates.messageCase) : '';
  const count = Array.from(text).length;
  const own = choices.filter((choice) => choice.source === 'own');
  const done = choices.filter((choice) => choice.source === 'done');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied('done'); } catch { setCopied('failed'); }
  };
  const option = (choice: ContactChoice) => (
    <label key={choice.ref} className="wa-choice__option" data-testid={`${testId}-choice-${choice.ref}`}>
      <input type="radio" name={`${id}-template`} value={choice.ref} checked={choice.ref === selected?.ref} onChange={() => { setRef(choice.ref); setCopied(''); }} />
      <span className="wa-choice__name">{choice.name}</span>
      {choice.ref === defaultRef ? <span className="wa-choice__badge">{t('whatsapp.picker.defaultBadge')}</span> : null}
    </label>
  );
  return (
    <div className="wa-choice__panel">
      <fieldset className="wa-choice__group" role="radiogroup" aria-labelledby={`${id}-legend`} data-testid={`${testId}-group`}>
        <legend id={`${id}-legend`} className="wa-choice__legend">{t('whatsapp.picker.title')}</legend>
        {own.length ? <div role="group" aria-labelledby={`${id}-own`} className="wa-choice__group"><p id={`${id}-own`} className="wa-choice__heading">{t('partner.contactMessage.fromProvider')}</p>{own.map(option)}</div> : null}
        {done.length ? <div role="group" aria-labelledby={`${id}-done`} className="wa-choice__group"><p id={`${id}-done`} className="wa-choice__heading">{t('whatsapp.picker.done')}</p>{done.map(option)}</div> : null}
      </fieldset>
      <div className="wa-choice__preview-head">
        <p id={`${id}-preview`}>{t('whatsapp.picker.preview')}</p>
        <span className="wa-choice__count" aria-hidden="true" data-testid={`${testId}-count`}>{t('whatsapp.picker.count', { count, max: WHATSAPP_TEXT_MAX })}</span>
      </div>
      <p className="wa-choice__preview" aria-live="polite" aria-labelledby={`${id}-preview`} data-testid={`${testId}-preview`}>{text}</p>
      <span className="wa-choice__hidden" aria-live="polite">{t('whatsapp.picker.countAnnounce', { count: Math.floor(count / 100) * 100, max: WHATSAPP_TEXT_MAX })}</span>
      <p className="wa-choice__hint">{t('whatsapp.picker.previewHint')}</p>
      {previewNote ? <p className="wa-choice__hint" data-testid={`${testId}-preview-note`}>{previewNote}</p> : null}
      <div className="wa-choice__actions">
        <PartnerLink {...link} template={templateParam(selected?.ref)} disclaimer={false} className="rsvp-button" onFollow={onFollow}
          {...(preview.providerName ? { accessibleName: t('whatsapp.open.actionFor', { name: preview.providerName }) } : {})} hint={t('whatsapp.open.hint')}>
          {t('whatsapp.open.action')}
        </PartnerLink>
        {scripted ? <button type="button" className="rsvp-button rsvp-button--secondary" onClick={() => { void copy(); }} data-testid={`${testId}-copy`}>{t('whatsapp.fallback.copyMessage')}</button> : null}
      </div>
      <p className="wa-choice__status" aria-live="polite" data-tone={copied === 'failed' ? 'error' : undefined} data-testid={`${testId}-copied`}>
        {copied === 'done' ? t('whatsapp.fallback.copiedMessage') : copied === 'failed' ? t('whatsapp.fallback.copyFailed') : ''}
      </p>
      <p className="wa-choice__hint">{t('partner.contactMessage.openedNote')}</p>
    </div>
  );
}
