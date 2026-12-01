import { ApiError } from "@rsvp/api-client";
import type { EditorSection } from "./routes";

/**
 * What the Celebration API refuses on a save, in the host's words and with the part of the invitation it belongs to.
 * One table maps the server's problem code (and its `field`) to a localized message, so no screen shows the server's
 * English title and every refusal can be placed next to its field (or at least on its part). Date and schedule
 * refusals keep their own handling in `celebration-errors.ts`.
 */
export interface SaveProblem {
  /** Full i18n key of the message. */
  readonly key: string;
  /** The part of the editor the refusal belongs to, when it can be told. */
  readonly section: EditorSection | "languages" | null;
  /** The one field that carries the message, when there is one. */
  readonly field: "slug" | "eventEndsAt" | null;
  /** True when the code is not one this table knows: only the part could be told, so the message stays the generic one. */
  readonly generic?: true;
}

const STATUS_BAD_REQUEST = 400;
const STATUS_CONFLICT = 409;
const STATUS_TOO_LARGE = 413;
const STATUS_VALIDATION = 422;
const STATUS_PRECONDITION_REQUIRED = 428;
const save = (code: string): string => `host.errors.save.${code}`;

const BY_CODE: Readonly<Record<string, SaveProblem>> = {
  INVALID_SLUG: { key: save("INVALID_SLUG"), section: "general", field: "slug" },
  RESERVED_SLUG: { key: save("RESERVED_SLUG"), section: "general", field: "slug" },
  SLUG_TAKEN: { key: "host.errors.slugTaken", section: "general", field: "slug" },
  SLUG_IMMUTABLE: { key: "host.errors.slugImmutable", section: "general", field: "slug" },
  CONTENT_TOO_LARGE: { key: save("CONTENT_TOO_LARGE"), section: null, field: null },
  INVALID_HOSTS: { key: save("INVALID_HOSTS"), section: "anfitriones", field: null },
  UNKNOWN_HOST_ROLE: { key: save("INVALID_HOSTS"), section: "anfitriones", field: null },
  INVALID_HOST_CONTACT: { key: save("INVALID_HOST_CONTACT"), section: null, field: null },
  HOST_CONTACT_CONSENT_REQUIRED: { key: save("HOST_CONTACT_CONSENT_REQUIRED"), section: null, field: null },
  INVALID_LOCALES: { key: save("INVALID_LOCALES"), section: "languages", field: null },
  UNSUPPORTED_LOCALE: { key: save("UNSUPPORTED_LOCALE"), section: "languages", field: null },
  INVALID_TRANSLATION: { key: save("INVALID_TRANSLATION"), section: "languages", field: null },
  INVALID_BLOCK_TRANSLATION: { key: save("INVALID_BLOCK_TRANSLATION"), section: "languages", field: null },
  INVALID_EVENT_END: { key: save("INVALID_EVENT_END"), section: "general", field: "eventEndsAt" },
  INVALID_TIME_ZONE: { key: save("INVALID_TIME_ZONE"), section: null, field: null },
  UNSUPPORTED_CURRENCY: { key: save("UNSUPPORTED_CURRENCY"), section: null, field: null },
  PRECONDITION_REQUIRED: { key: save("PRECONDITION_REQUIRED"), section: null, field: null }
};

const SECTION_OF_FIELD: Readonly<Record<string, EditorSection | "languages">> = {
  slug: "general", title: "general", subtitle: "general", eventDate: "general", eventEndsAt: "general", venueName: "general",
  hosts: "anfitriones", venues: "lugares", locations: "lugares", story: "historia", schedule: "itinerario",
  dressCode: "secciones", faq: "secciones", recommendations: "secciones",
  translations: "languages", supportedLocales: "languages", defaultLocale: "languages"
};

/** The part a server field path («content.venues.0.name», «slug») belongs to. */
export function sectionOfField(path: unknown): EditorSection | "languages" | null {
  if (typeof path !== "string") return null;
  const [first, second] = path.split(".");
  const head = first === "content" ? second : first;
  return head ? SECTION_OF_FIELD[head] ?? null : null;
}

function issuePath(problem: ApiError["problem"]): string | null {
  const issues = problem?.["issues"];
  const first = Array.isArray(issues) ? (issues[0] as { path?: unknown } | undefined) : undefined;
  return typeof first?.path === "string" ? first.path : null;
}

/** The refusal behind `error` (a 400, 413, 422 or 428, or a 409 about the link), or null when it is not a refusal of the data. */
export function saveProblem(error: unknown): SaveProblem | null {
  if (!(error instanceof ApiError)) return null;
  const code = error.problem?.code ?? "";
  const known = BY_CODE[code];
  if (known && (error.status === STATUS_VALIDATION || error.status === STATUS_CONFLICT || error.status === STATUS_BAD_REQUEST || error.status === STATUS_PRECONDITION_REQUIRED)) return known;
  if (error.status === STATUS_TOO_LARGE) return BY_CODE["CONTENT_TOO_LARGE"] ?? null;
  if (error.status === STATUS_BAD_REQUEST) return { key: save("BAD_REQUEST"), section: sectionOfField(issuePath(error.problem)), field: null, ...(code === "BAD_REQUEST" ? {} : { generic: true as const }) };
  if (error.status === STATUS_VALIDATION) return { key: save("INVALID"), section: sectionOfField(error.problem?.field), field: null, generic: true };
  return null;
}
