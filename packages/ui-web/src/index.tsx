'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { createContext, useContext, useEffect, useId, useState } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, PropsWithChildren, ReactNode } from 'react';
import { cn } from './cn';
import { defaultStrings, type UiStrings } from './strings';

export { cn } from './cn';
export { defaultStrings, stringsFor, type UiStrings } from './strings';

export type State = 'default' | 'loading' | 'error' | 'empty' | 'disabled';
export const componentStates: State[] = ['default', 'loading', 'error', 'empty', 'disabled'];

const StringsContext = createContext<UiStrings>(defaultStrings);
/** Supplies localized copy to every primitive. Without it the es-BO defaults apply. */
export function UiProvider({ strings, children }: PropsWithChildren<{ strings?: Partial<UiStrings> }>) {
  return <StringsContext.Provider value={{ ...defaultStrings, ...strings }}>{children}</StringsContext.Provider>;
}
const useStrings = () => useContext(StringsContext);

const unavailable = (state: State) => state === 'disabled' || state === 'loading';

function Status({ state, error, id }: { state: State; error?: string; id?: string }) {
  const t = useStrings();
  if (state === 'loading') return <p id={id} role="status" className="text-sm text-text-muted">{t.loading}</p>;
  if (state === 'empty') return <p id={id} className="text-sm text-text-muted">{t.empty}</p>;
  if (state === 'error' || error) return <p id={id} role="alert" className="text-sm font-medium text-danger">{error ?? t.genericError}</p>;
  return null;
}

const focusRing = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-primary';

export const buttonVariants = cva(
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 font-semibold transition-[transform,box-shadow] duration-200 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-55 ${focusRing}`,
  {
    variants: {
      variant: {
        primary: 'bg-primary text-on-primary hover:shadow-md',
        secondary: 'bg-primary-muted text-primary hover:shadow-sm',
        ghost: 'bg-transparent text-primary hover:bg-primary-muted',
        danger: 'bg-danger text-on-danger hover:shadow-md'
      }
    },
    defaultVariants: { variant: 'primary' }
  }
);

export type ButtonProps = PropsWithChildren<{
  state?: State;
  /** Same name as the native package; `onClick` stays available for DOM-style callers. */
  onPress?: () => void;
} & VariantProps<typeof buttonVariants> & ButtonHTMLAttributes<HTMLButtonElement>>;

/** An event type code (WEDDING, BABY_SHOWER): the same shape the redirector accepts; anything else is not sent. */
const EVENT_TYPE_SHAPE = /^[A-Z][A-Z0-9_]{1,59}$/;
const LISTING_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** W5-4 (provider-catalog 3.19.0): `template` of /r, `done:<library id>` or `own:<uuid>` (at most 120 characters). Anything else is not sent. */
const TEMPLATE_REF = /^(?:done:[a-z0-9.]{1,115}|own:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
export type PartnerDestination = 'OFFICIAL_SITE' | 'LANDING' | 'WHATSAPP' | 'PHONE' | 'EMAIL' | 'INSTAGRAM' | 'PRODUCT_PAGE';
/**
 * Surface of a click. `PREVIEW` (the provider portal or moderation previewing a page): per provider-catalog 3.8.0 the click is recorded as an
 * invalid (non-billable) lead with reason `PREVIEW`, with or without `ctx`. Restricting PREVIEW to the portal's own signed `ctx` is not in this
 * contract (it arrives with BE R6b, #166), so today anyone can append `surface=PREVIEW` to a link and the click is not billed.
 */
export type PartnerSurface = 'PUBLIC_SITE' | 'SEARCH' | 'CELEBRATION_SITE' | 'GIFT_LIST' | 'EMAIL' | 'APP' | 'QUOTE_FORM' | 'PREVIEW';
/**
 * A `ctx` (the member's signed lead context) is only valid together with the celebration it was signed for, so the type demands `celebrationId`
 * whenever `ctx` is a value. Without a celebration there is no `ctx`.
 */
export interface PartnerGiftContext {
  /** Public slug of the celebration; with `celebrationId` (always send both) it fills {celebracion}, {fecha} and {entrega} of the WhatsApp message. */
  celebrationSlug?: string;
  /** The gift of the guest's list the click comes from (stored with the lead, never shown to the provider). */
  giftItemId?: string;
  /** The product version (the gift's `variantCode`). */
  variant?: string | null;
  /** Units the guest wants, a positive integer: {cantidad}. */
  quantity?: number;
  /** City slug of the celebration, when known: {ciudad}. */
  city?: string;
  /** Event type code of the celebration (`eventType.code` of its public view): the provider reports break leads down by it. */
  eventType?: string;
}
export type PartnerLinkContext =
  | ({ celebrationId: string; ctx?: string | null } & PartnerGiftContext)
  | { celebrationId?: undefined; ctx?: undefined };
/**
 * W5-4: the message the visitor picked before WhatsApp opens. `template` picks among texts the provider or DOne stored (it never carries text);
 * `messageCase` is only `PROVIDER_INBOUND_GENERAL`, from the microsite or the card (no specific offer). Neither carries the visitor's data (PF-1).
 */
export interface PartnerMessageChoice { template?: string | null; messageCase?: 'PROVIDER_INBOUND_GENERAL' }
export type PartnerRedirectOptions = { destination?: PartnerDestination; surface?: PartnerSurface; /** es-BO, en-US or pt-BR (3.19.0): the language of the provider's template. */ locale?: string } & PartnerMessageChoice & PartnerLinkContext;

/**
 * The only way to point at a partner: the redirector `/r/{listingId}`, which records the lead and answers 302. Never the partner URL.
 * With `ctx` the result is a bearer link (whoever holds it clicks for free in the member's name): use it only to navigate, never as a visible or copyable `href`.
 */
export function partnerRedirectHref(listingId: string, options: PartnerRedirectOptions = {}): string {
  if (!LISTING_ID.test(listingId)) throw new Error('PartnerLink needs a listing id (UUID), never a partner URL');
  const query = new URLSearchParams();
  if (options.destination) query.set('destination', options.destination);
  if (options.surface) query.set('surface', options.surface);
  if (options.celebrationId) {
    query.set('celebrationId', options.celebrationId);
    // R5: what the redirector needs to resolve the WhatsApp message on the server. Never the guest's name, phone or id (PF-1).
    if (options.celebrationSlug) query.set('celebrationSlug', options.celebrationSlug);
    if (options.giftItemId) query.set('giftItemId', options.giftItemId);
    if (options.variant) query.set('variant', options.variant);
    if (Number.isInteger(options.quantity) && (options.quantity ?? 0) > 0) query.set('quantity', String(options.quantity));
    if (options.city) query.set('city', options.city);
    if (options.eventType && EVENT_TYPE_SHAPE.test(options.eventType)) query.set('eventType', options.eventType);
  }
  if (options.locale) query.set('locale', options.locale);
  // W5-4: a malformed reference is not sent, so the provider's default applies and the redirect still lands.
  if (options.template && TEMPLATE_REF.test(options.template)) query.set('template', options.template);
  if (options.messageCase === 'PROVIDER_INBOUND_GENERAL') query.set('messageCase', options.messageCase);
  // R6a: the member's signed lead context (opaque, ~5 min).
  if (options.ctx) query.set('ctx', options.ctx);
  const text = query.toString();
  return `/r/${encodeURIComponent(listingId)}${text ? `?${text}` : ''}`;
}

/**
 * A link to a partner. It takes a listing id, not a URL, so a direct partner link is impossible by construction; the rel is always
 * `sponsored nofollow` and the disclaimer travels with the link (visible, and tied to it with aria-describedby).
 *
 * R6a: the DOM `href` NEVER carries `ctx` (the lead context is a bearer: «copy link address», a long-press or a middle-click preview would hand it
 * out). It is added only when navigating: a plain click or Enter opens it in this tab, ctrl/cmd/shift-click and middle-click in a new tab. The browser
 * context menu («open in new tab») uses the `href`, so that click is evaluated without a member context (billed as a normal visitor's).
 *
 * Limits of navigating with `window.open(..., 'noopener')` instead of the `href` (all of them fall back to a click without a member context, never to a leak):
 *  1. A blocked pop-up cannot be detected: with `noopener` it always returns null, so a blocked new tab is silent (a click that is a user gesture is rarely blocked).
 *  2. Safari fires no `click` for a middle-click on a link (it opens the `href` directly), so there the new tab carries no `ctx`.
 *  3. Before hydration the handlers do not exist: a click then follows the plain `href` and carries no `ctx`.
 */
export function PartnerLink({ listingId, children, className, disclaimer = true, onFollow, accessibleName, hint, ...link }: PropsWithChildren<{ listingId: string; className?: string; disclaimer?: boolean; /** R5: called when the visitor follows the link (click, Enter or middle click), before leaving: the gift list records the attempt for «¿Lo compraste?». */ onFollow?: () => void;
  /** W5: a fuller name for screen readers than the visible words («Abrir WhatsApp para escribir a {nombre}»). */ accessibleName?: string;
  /** W5: where the link goes («Sale de DOne»), read after the name (aria-describedby), never shown. */ hint?: string } & PartnerRedirectOptions>) {
  const t = useStrings();
  const id = useId();
  const hintId = `${id}-hint`;
  const describedBy = [disclaimer ? id : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  const href = partnerRedirectHref(listingId, { ...link, ctx: undefined });
  const bearer = link.ctx ? partnerRedirectHref(listingId, link) : null;
  return (
    <span className="inline-flex flex-col gap-1">
      <a
        href={href}
        rel="sponsored nofollow noopener"
        aria-describedby={describedBy}
        aria-label={accessibleName}
        className={cn(buttonVariants({ variant: 'secondary' }), className)}
        onClick={bearer || onFollow ? (event) => {
          if (event.defaultPrevented || event.altKey || event.button !== 0) return;
          onFollow?.();
          if (!bearer) return;
          event.preventDefault();
          if (event.metaKey || event.ctrlKey || event.shiftKey) window.open(bearer, '_blank', 'noopener');
          else window.open(bearer, '_self');
        } : undefined}
        onAuxClick={bearer || onFollow ? (event) => {
          if (event.button !== 1) return;
          onFollow?.();
          if (!bearer) return;
          event.preventDefault();
          window.open(bearer, '_blank', 'noopener');
        } : undefined}
      >{children}</a>
      {disclaimer ? <span id={id} className="text-xs text-text-muted">{t.partnerDisclaimer}</span> : null}
      {hint ? <span id={hintId} hidden>{hint}</span> : null}
    </span>
  );
}

export function Button({ children, variant, state = 'default', className, onPress, onClick, ...props }: ButtonProps) {
  const t = useStrings();
  return (
    <button
      type="button"
      className={cn(buttonVariants({ variant }), className)}
      aria-busy={state === 'loading' || undefined}
      disabled={unavailable(state)}
      onClick={(event) => { onClick?.(event); onPress?.(); }}
      {...props}
    >
      {state === 'loading' ? t.loading : children}
    </button>
  );
}

const fieldControl = (invalid: boolean) => cn(
  `min-h-11 w-full rounded-md border bg-surface px-3 text-text disabled:cursor-not-allowed disabled:opacity-55 ${focusRing}`,
  invalid ? 'border-danger' : 'border-border'
);

function Field({ label, htmlFor, children, state, error }: { label: string; htmlFor: string; children: ReactNode; state: State; error?: string }) {
  return (
    <div className="grid max-w-md gap-1.5">
      <label htmlFor={htmlFor} className="font-semibold text-text">{label}</label>
      {state === 'empty' ? null : children}
      <Status state={state} error={error} id={`${htmlFor}-status`} />
    </div>
  );
}

export function Input({ label, state = 'default', error, id, className, ...props }: { label: string; state?: State; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const generated = useId();
  const inputId = id ?? generated;
  return (
    <Field label={label} htmlFor={inputId} state={state} error={error}>
      <input id={inputId} className={cn(fieldControl(state === 'error' || Boolean(error)), className)} disabled={unavailable(state)} aria-invalid={state === 'error' || Boolean(error) || undefined} aria-describedby={error || state === 'error' ? `${inputId}-status` : undefined} {...props} />
    </Field>
  );
}

export function Select({ label, options, value, onChange, state = 'default', error }: { label: string; options: { label: string; value: string }[]; value?: string; onChange?: (value: string) => void; state?: State; error?: string }) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} state={state} error={error}>
      <select id={id} value={value} className={fieldControl(state === 'error' || Boolean(error))} disabled={unavailable(state)} aria-invalid={state === 'error' || Boolean(error) || undefined} onChange={(event) => onChange?.(event.target.value)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </Field>
  );
}

export function Checkbox({ label, value, onChange, state = 'default', error }: { label: string; value: boolean; onChange?: (value: boolean) => void; state?: State; error?: string }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="flex min-h-11 items-center gap-2 text-text">
        <input id={id} type="checkbox" className={cn('size-5 accent-primary', focusRing)} checked={value} disabled={unavailable(state)} aria-invalid={state === 'error' || Boolean(error) || undefined} onChange={(event) => onChange?.(event.target.checked)} />
        {label}
      </label>
      <Status state={state} error={error} />
    </div>
  );
}

export function Card({ children, state = 'default', className }: PropsWithChildren<{ state?: State; className?: string }>) {
  return (
    <section className={cn('grid gap-3 rounded-lg border border-border bg-surface p-4 text-text', className)}>
      <Status state={state} />
      {state === 'default' || state === 'disabled' ? children : null}
    </section>
  );
}

type OverlayProps = PropsWithChildren<{ visible: boolean; onClose: () => void; title: string; state?: State }>;

function Overlay({ visible, onClose, title, children, state = 'default', layout }: OverlayProps & { layout: 'sheet' | 'modal' }) {
  const t = useStrings();
  return (
    <Dialog.Root open={visible} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-night/60" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed z-50 grid gap-4 bg-surface p-5 text-text shadow-lg',
            layout === 'sheet' ? 'inset-x-0 bottom-0 rounded-t-xl md:inset-y-0 md:left-auto md:right-0 md:w-[34rem] md:max-w-full md:rounded-none' : 'left-1/2 top-1/2 w-[min(90vw,32rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg'
          )}
        >
          <Dialog.Title className="font-display text-xl font-bold">{title}</Dialog.Title>
          <Status state={state} />
          {state === 'default' && children}
          <Dialog.Close asChild><Button variant="secondary">{t.close}</Button></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export const Sheet = (props: OverlayProps) => <Overlay {...props} layout="sheet" />;
export const Modal = (props: OverlayProps) => <Overlay {...props} layout="modal" />;

export type ToastTone = 'neutral' | 'success' | 'error';
const toastTone: Record<ToastTone, string> = { neutral: 'bg-text text-surface', success: 'bg-success text-on-primary', error: 'bg-danger text-on-danger' };

export function Toast({ message, visible, onDismiss, state = 'default', tone, durationMs = 6000 }: { message: string; visible: boolean; onDismiss?: () => void; state?: State; tone?: ToastTone; durationMs?: number }) {
  const t = useStrings();
  const resolved: ToastTone = tone ?? (state === 'error' ? 'error' : 'neutral');
  useEffect(() => {
    if (!visible || !onDismiss || durationMs <= 0) return undefined;
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [visible, onDismiss, durationMs, message]);
  if (!visible) return null;
  return (
    <div role={resolved === 'error' ? 'alert' : 'status'} className={cn('fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-md px-4 py-3 shadow-md', toastTone[resolved])}>
      <span>{state === 'error' && !tone ? t.genericError : message}</span>
      {onDismiss && <button type="button" aria-label={t.dismiss} className={cn('min-h-11 min-w-11 rounded-md font-bold', focusRing)} onClick={onDismiss}>×</button>}
    </div>
  );
}

export function Table({ columns, rows, state = 'default', emptyMessage }: { columns: string[]; rows: string[][]; state?: State; emptyMessage?: string }) {
  const t = useStrings();
  const note = state === 'loading' || state === 'error' ? <Status state={state} /> : rows.length === 0 || state === 'empty' ? emptyMessage ?? t.emptyTable : null;
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full border-collapse text-left text-text">
        <thead><tr>{columns.map((column) => <th key={column} scope="col" className="bg-surface-muted p-3 font-semibold">{column}</th>)}</tr></thead>
        <tbody>
          {note ? <tr><td colSpan={columns.length} className="p-3 text-text-muted">{note}</td></tr> : rows.map((row, index) => <tr key={index} className="border-t border-border">{row.map((cell, cellIndex) => <td key={cellIndex} className="p-3">{cell}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function DatePicker({ label, value, onChange, state = 'default', error }: { label: string; value?: string; onChange?: (value: string) => void; state?: State; error?: string }) {
  return <Input label={label} type="date" value={value} onChange={(event) => onChange?.(event.target.value)} state={state} error={error} />;
}

export function FileUpload({ label, fileName, onSelect, state = 'default', error, accept }: { label: string; fileName?: string; onSelect?: (file?: File) => void; state?: State; error?: string; accept?: string }) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} state={state} error={error}>
      <input id={id} type="file" accept={accept} className={cn(fieldControl(state === 'error' || Boolean(error)), 'py-2')} disabled={unavailable(state)} onChange={(event) => onSelect?.(event.target.files?.[0])} />
      {fileName && <small className="text-text-muted">{fileName}</small>}
    </Field>
  );
}

export function ComponentCatalog() {
  const t = useStrings();
  const demoRows = [[t.catalogRowName, t.catalogRowStatus]];
  const [checked, setChecked] = useState(false);
  const [choice, setChoice] = useState('uno');
  const [modal, setModal] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState(false);
  const options = [{ label: t.catalogOptionOne, value: 'uno' }, { label: t.catalogOptionTwo, value: 'dos' }];
  return (
    <main className="mx-auto grid w-[min(100%-2rem,70rem)] grid-cols-1 gap-6 py-8 text-text [&>*]:min-w-0">
      <h1 className="font-display text-[clamp(1.75rem,7vw,3rem)] font-bold">{t.catalogTitle}</h1>
      <Card><p>{t.catalogIntro}</p></Card>
      <section aria-labelledby="cat-actions" className="grid gap-3"><h2 id="cat-actions" className="font-display text-xl font-bold">{t.catalogActions}</h2>
        <div className="flex flex-wrap gap-3">
          {(['primary', 'secondary', 'ghost', 'danger'] as const).map((variant) => <Button key={variant} variant={variant} onPress={() => setToast(true)}>{variant}</Button>)}
          <Button state="loading">{t.catalogSave}</Button><Button state="disabled">{t.catalogBlocked}</Button>
        </div>
        <div className="flex flex-wrap gap-3"><Button variant="secondary" onPress={() => setModal(true)}>{t.catalogOpenDialog}</Button><Button variant="secondary" onPress={() => setSheet(true)}>{t.catalogOpenPanel}</Button></div>
      </section>
      {componentStates.map((state) => (
        <section key={state} aria-label={`${t.catalogState} ${state}`} className="grid gap-3"><h2 className="font-display text-xl font-bold">{t.catalogState} {state}</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 [&>*]:min-w-0">
            <Input label={t.catalogName} placeholder={t.catalogNamePlaceholder} state={state} error={state === 'error' ? t.catalogNameError : undefined} />
            <Select label={t.catalogOption} value={choice} onChange={setChoice} options={options} state={state} error={state === 'error' ? t.catalogOptionError : undefined} />
            <Checkbox label={t.catalogTerms} value={checked} onChange={setChecked} state={state} error={state === 'error' ? t.catalogTermsError : undefined} />
            <DatePicker label={t.catalogDate} state={state} />
            <FileUpload label={t.catalogAttachment} state={state} />
            <Card state={state}><p>{t.catalogCard}</p></Card>
          </div>
          <Table columns={[t.catalogColName, t.catalogColStatus]} rows={demoRows} state={state} />
        </section>
      ))}
      <Modal visible={modal} onClose={() => setModal(false)} title={t.catalogDialog}><p>{t.catalogDialogBody}</p></Modal>
      <Sheet visible={sheet} onClose={() => setSheet(false)} title={t.catalogPanel}><p>{t.catalogPanelBody}</p></Sheet>
      <Toast visible={toast} message={t.catalogDone} tone="success" onDismiss={() => setToast(false)} />
    </main>
  );
}
