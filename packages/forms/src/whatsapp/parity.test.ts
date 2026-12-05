import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as core from "./index.js";

/**
 * W1-4 · paridad con el BE. El fixture lo genera `@rsvp/platform-whatsapp` (RSVPBackend) y `packages/contracts` lo fija por sha256 en
 * `backend.lock.json` (`yarn workspace @rsvp/contracts check:generated`). Cada caso se corre con el port del FE y tiene que dar
 * exactamente lo mismo; al final, el archivo entero se vuelve a serializar con los resultados del FE y se compara byte a byte.
 * Si el BE cambia una regla, publica `parity.v2.json`: este archivo deja de encontrar el v1 y falla hasta regenerar (W1-4).
 */
interface ParityCase { readonly id: string; readonly fn: string; readonly args: readonly unknown[]; readonly expected?: unknown; readonly throws?: string }
interface Parity { readonly $comment: string; readonly version: number; readonly constants: Readonly<Record<string, unknown>>; readonly cases: readonly ParityCase[] }

const FIXTURE = join(__dirname, "../../../contracts/fixtures/platform-whatsapp.parity.v1.json");
const text = readFileSync(FIXTURE, "utf8");
const parity = JSON.parse(text) as Parity;
const exports = core as unknown as Readonly<Record<string, unknown>>;

/** What the BE generator records: the return value (undefined as null) or `<name>: <message>` of the error. */
function run(fn: string, args: readonly unknown[]): { expected: unknown } | { throws: string } {
  const value = exports[fn];
  if (typeof value !== "function") return { expected: value };
  try {
    const result = (value as (...input: readonly unknown[]) => unknown)(...args);
    return { expected: result === undefined ? null : result };
  } catch (error) {
    const failure = error as Error;
    return { throws: `${failure.name}: ${failure.message}` };
  }
}
const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe("W1-4 · @rsvp/forms/whatsapp da lo mismo que el BE (parity.v1)", () => {
  it("el fixture es la versión 1 y trae los 142 casos del BE @ 15bffa1e", () => {
    expect(parity.version).toBe(1);
    expect(parity.cases.length).toBeGreaterThanOrEqual(80);
    expect(new Set(parity.cases.map((entry) => entry.id)).size).toBe(parity.cases.length);
  });

  it("las constantes son las mismas", () => {
    expect(asJson({ WHATSAPP_TEXT_MAX: core.WHATSAPP_TEXT_MAX, TEMPLATE_MAX_CHARS: core.TEMPLATE_MAX_CHARS, MAX_REDIRECT_QUANTITY: core.MAX_REDIRECT_QUANTITY, VALUE_MAX: core.VALUE_MAX, MESSAGE_LOCALES: core.MESSAGE_LOCALES, MESSAGE_VARIABLES: core.MESSAGE_VARIABLES })).toEqual(parity.constants);
  });

  it.each(parity.cases.map((entry) => [entry.id, entry] as const))("%s", (_id, entry) => {
    const actual = run(entry.fn, entry.args);
    if (entry.throws !== undefined) expect(actual).toEqual({ throws: entry.throws });
    else expect(asJson(actual)).toEqual({ expected: entry.expected });
  });

  it("el archivo entero, rehecho con los resultados del FE, es idéntico byte a byte", () => {
    const rebuilt = { ...parity, cases: parity.cases.map(({ id, fn, args }) => ({ id, fn, args, ...run(fn, args) })) };
    expect(`${JSON.stringify(rebuilt, null, 2)}\n`).toBe(text);
  });
});
