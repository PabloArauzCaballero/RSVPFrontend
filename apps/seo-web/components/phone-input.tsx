'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { dialCountry, flagOf, isValidPhone, phoneCountries, phoneNameLocale, toE164, DEFAULT_PHONE_COUNTRY } from '@rsvp/forms';
import { createTranslator, type AppLocale } from '@rsvp/i18n/server';
import './phone-input.css';

/**
 * V1–V4 · The public site's phone field (the quote form): the same rule as the app's `PhoneField`, written for the web because
 * seo-web does not use the app's primitives. A country button (flag and calling code; Bolivia first and already chosen) opens a
 * panel with a search by name or code; the number goes in its own input. The form receives `name` already in E.164 through a
 * hidden input (`+59177377232`), or "" when nothing was typed. The field only judges when the person leaves it (V2).
 */

const normalize = (value: string): string => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export interface PhoneInputProps {
  readonly id: string;
  /** Name of the hidden input the form reads (E.164 or ""). */
  readonly name: string;
  readonly label: string;
  readonly locale: AppLocale;
  /** A message from the last send; it hides once the person edits the number. */
  readonly error?: string | null;
  /** Message for a number that is not complete (shown on leaving the field). */
  readonly invalidMessage: string;
}

export function PhoneInput({ id, name, label, locale, error, invalidMessage }: PhoneInputProps) {
  const t = useMemo(() => createTranslator(locale), [locale]);
  const lang = phoneNameLocale(locale);
  const countries = useMemo(() => phoneCountries(locale), [locale]);
  const [country, setCountry] = useState(DEFAULT_PHONE_COUNTRY);
  const [local, setLocal] = useState('');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [checked, setChecked] = useState<string | null>(null);
  const [edited, setEdited] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const errorId = `${id}-err`;
  const value = toE164({ country, local });
  const chosen = dialCountry(country);
  const countryLabel = t('phoneField.country');
  const shown = edited ? checked : (error ?? checked);

  useEffect(() => { setEdited(false); }, [error]);
  useEffect(() => {
    if (!open) return undefined;
    search.current?.focus();
    const outside = (event: MouseEvent) => { if (!panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open]);

  const close = () => { setOpen(false); setQuery(''); trigger.current?.focus(); };
  const needle = normalize(query);
  const listed = needle ? countries.filter((item) => normalize(`${item.names.es} ${item.names.en} ${item.names.pt} ${item.iso} +${item.dial}`).includes(needle)) : countries;

  return (
    <div className="rsvp-field phone-input">
      <label htmlFor={id}>{label}</label>
      <div className="phone-input__row">
        <button ref={trigger} type="button" className="phone-input__country" aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId} aria-invalid={shown ? true : undefined} data-testid={`${id}-country`}
          aria-label={`${countryLabel}: ${chosen ? `${chosen.names[lang]} (+${chosen.dial})` : country}`} onClick={() => setOpen((current) => !current)}>
          <span aria-hidden="true">{flagOf(country)}</span> +{chosen?.dial}
        </button>
        <input id={id} type="tel" inputMode="tel" autoComplete="tel" value={local} placeholder={country === 'BO' ? '71234567' : undefined} maxLength={24}
          aria-invalid={shown ? true : undefined} aria-describedby={shown ? errorId : undefined}
          onChange={(event) => { setLocal(event.target.value); setChecked(null); setEdited(true); }}
          onBlur={() => setChecked(value && !isValidPhone(value) ? invalidMessage : null)} />
        <input type="hidden" name={name} value={value} />
      </div>
      {open ? (
        <div ref={panel} id={panelId} role="dialog" aria-label={countryLabel} className="phone-input__panel" data-testid={`${id}-panel`} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); close(); } }}>
          <input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('ui.searchPlaceholder')} aria-label={`${t('ui.searchPlaceholder')}: ${countryLabel}`} data-testid={`${id}-search`} />
          {listed.length ? null : <p role="status" className="rsvp-hint">{t('ui.searchNoResults')}</p>}
          <div role="radiogroup" aria-label={countryLabel} className="phone-input__list">
            {listed.map((item) => (
              <button key={item.iso} type="button" role="radio" aria-checked={item.iso === country} data-testid={`${id}-option-${item.iso}`}
                aria-label={`${item.names[lang]} (+${item.dial})`} onClick={() => { setCountry(item.iso); setChecked(null); setEdited(true); close(); }}>
                <span aria-hidden="true">{flagOf(item.iso)}</span> {item.names[lang]} <span className="phone-input__dial">+{item.dial}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {shown ? <span id={errorId} className="rsvp-error" role="alert">{shown}</span> : null}
    </div>
  );
}
