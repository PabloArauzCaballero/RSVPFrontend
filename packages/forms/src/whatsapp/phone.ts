import { dialCountry, isValidPhone, parsePhone } from '../phone.js';
import { readWhatsappNumber } from './link.js';

/**
 * Lo único del FE que no está en el BE (W1-4): leer el número que guardó el campo de teléfono con país (FE #289) y mostrarlo.
 *
 * `readWhatsappNumber` es el port exacto del BE y acepta de 7 a 15 dígitos (lo que siempre aceptaron los destinos `wa.me`), así que no
 * se le cambia la regla: la paridad lo exige. Lo que escribe una persona en el campo de V-T se valida además con `isValidPhone`, la regla
 * de FE #289 (de 8 a 15 dígitos y el largo nacional conocido: Bolivia, 8). Ninguna de las dos adivina el país.
 */

/**
 * El número E.164 de un valor del campo de teléfono (o de un `wa.me` viejo), o null. Un número sin código de país es null: el campo de
 * V-T siempre guarda E.164 y un valor sin `+` no se lee como boliviano por suposición.
 */
export function whatsappPhoneOf(value: string | null | undefined): string | null {
  const read = readWhatsappNumber(value);
  if (!read) return null;
  return isValidPhone(read.e164) ? read.e164 : null;
}

/** El número para leerlo y copiarlo: `+591 77377232` (código y número nacional separados). Un valor que no es E.164 queda igual. */
export function whatsappPhoneLabel(e164: string): string {
  if (!/^\+[1-9]\d{6,14}$/u.test(e164)) return e164;
  const { country, local } = parsePhone(e164);
  const dial = dialCountry(country)?.dial;
  return dial && e164 === `+${dial}${local}` ? `+${dial} ${local}` : e164;
}
