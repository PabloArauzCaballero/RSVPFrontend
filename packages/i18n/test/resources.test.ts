import { describe, expect, it } from "vitest";
import { createTranslator, resources } from "../src/index.js";

type Tree = { readonly [key: string]: string | Tree };
const leaves = (tree: Tree, prefix = ""): string[] =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [`${prefix}${key}`] : leaves(value, `${prefix}${key}.`)));

describe("translation resources", () => {
  it("es-BO and en-US have exactly the same keys, none empty", () => {
    const es = leaves(resources["es-BO"] as Tree).sort();
    const en = leaves(resources["en-US"] as Tree).sort();
    expect(en).toEqual(es);
    const empty = (tree: Tree): string[] => leaves(tree).filter((path) => !String(path.split(".").reduce<unknown>((node, key) => (node as Tree)[key], tree)).trim());
    expect(empty(resources["es-BO"] as Tree)).toEqual([]);
    expect(empty(resources["en-US"] as Tree)).toEqual([]);
  });

  it("the synchronous translator interpolates and pluralises", () => {
    const es = createTranslator("es-BO");
    expect(es("celebration.hero.countdown", { count: 1 })).toBe("Falta 1 día");
    expect(es("celebration.hero.countdown", { count: 64 })).toBe("Faltan 64 días");
    expect(createTranslator("en-US")("celebration.hero.countdown", { count: 64 })).toBe("64 days to go");
    expect(createTranslator("en-US")("celebration.sections.schedule")).toBe("Schedule");
  });
});

describe("R8a · gifts button on the invitation", () => {
  it("publishes one label per gifts summary status in both languages", () => {
    const es = createTranslator("es-BO");
    const en = createTranslator("en-US");
    expect([es("gifts.guest.cta.open"), es("gifts.guest.cta.empty"), es("gifts.guest.cta.closed")]).toEqual(["Ver regalos", "Lista de regalos (pronto)", "Ver regalos"]);
    expect([en("gifts.guest.cta.open"), en("gifts.guest.cta.empty"), en("gifts.guest.cta.closed")]).toEqual(["View gifts", "Gift list (coming soon)", "View gifts"]);
  });
});

describe("B6 · legal texts", () => {
  it("every section of both documents has a heading and a body in both languages, and both carry the same version", async () => {
    const { LEGAL_DOCUMENTS, legalBlocks } = await import("../src/index.js");
    for (const locale of ["es-BO", "en-US"] as const) {
      const t = createTranslator(locale);
      for (const [document, { sections }] of Object.entries(LEGAL_DOCUMENTS)) {
        for (const section of sections) {
          expect(t(`legal.${document}.sections.${section}.heading`)).not.toContain("legal.");
          expect(legalBlocks(t(`legal.${document}.sections.${section}.body`)).length).toBeGreaterThan(0);
        }
      }
    }
    expect(createTranslator("en-US")("legal.version")).toBe(createTranslator("es-BO")("legal.version"));
  });

  it("the retention section states the D-5 periods: cascade deletion, 12 months after the event, backups 90 days", () => {
    const es = createTranslator("es-BO")("legal.privacy.sections.retention.body");
    expect(es).toMatch(/12 meses después de la fecha del evento/);
    expect(es).toMatch(/90 días/);
    expect(es).toMatch(/en cascada/);
    expect(createTranslator("en-US")("legal.privacy.sections.retention.body")).toMatch(/12 months after the event date[\s\S]*90 days/);
  });

  it("splits a body into paragraphs, lists and subheadings", async () => {
    const { legalBlocks } = await import("../src/index.js");
    expect(legalBlocks("Intro:\n- uno\n- dos\n\nCierre.")).toEqual([{ kind: "paragraph", text: "Intro:" }, { kind: "list", items: ["uno", "dos"] }, { kind: "paragraph", text: "Cierre." }]);
    expect(legalBlocks("### Anfitriones\n- nombre\n### Invitados\nTexto\n- respuesta")).toEqual([
      { kind: "heading", text: "Anfitriones" }, { kind: "list", items: ["nombre"] }, { kind: "heading", text: "Invitados" }, { kind: "paragraph", text: "Texto" }, { kind: "list", items: ["respuesta"] }
    ]);
  });

  it("L5 · the version line shows the version and the date it took effect", async () => {
    const { legalVersionLine } = await import("../src/index.js");
    expect(legalVersionLine(createTranslator("es-BO"))).toBe("Versión 2026-12-06 · Vigente desde el 6 de diciembre de 2026");
    expect(legalVersionLine(createTranslator("en-US"))).toBe("Version 2026-12-06 · In effect since December 6, 2026");
  });

  it("L5 · sign-up can only send a dated release as termsVersion, never a draft", async () => {
    const { acceptedLegalVersion } = await import("../src/index.js");
    for (const locale of ["es-BO", "en-US"] as const) expect(acceptedLegalVersion(createTranslator(locale))).toBe("2026-12-06");
    const fake = (version: string) => (key: string) => key === "legal.version" ? version : key;
    for (const version of ["2026-12-01-borrador", "Borrador-2026", "legal.version", ""]) expect(() => acceptedLegalVersion(fake(version))).toThrow(/cannot be accepted/);
  });

  it("PF-10 · the privacy policy says the host's editor opens the map on its own (decision of 2026-12-04, issue #288)", () => {
    // The editor shows the marked place's OpenStreetMap map without a tap (FE #290); the policy must say so beside «Ver mapa».
    expect(createTranslator("es-BO")("legal.privacy.sections.sharing.body")).toContain(
      "que reciben tu IP. En el editor de la invitación, el mapa del lugar marcado se abre solo, así que el dispositivo del anfitrión lo descarga sin tocar «Ver mapa»."
    );
    expect(createTranslator("en-US")("legal.privacy.sections.sharing.body")).toContain(
      "which receive your IP. In the invitation editor, the map of the marked place opens on its own, so the host's device downloads it without tapping «Show map»."
    );
  });

  it("PF-1 / PF-10 · the privacy policy says the host can write to a guest from their own WhatsApp (P-2, FE #296)", () => {
    // Plan WhatsApp 04-12 (W3/W6): DOne builds the wa.me link with the guest's personal link; the host sends it, DOne does not.
    const policy = (locale: "es-BO" | "en-US") => createTranslator(locale)("legal.privacy.sections.sharing.body");
    expect(policy("es-BO")).toContain("### Dentro de DOne\n- El anfitrión y los organizadores que él autoriza ven a sus invitados y sus respuestas.\n- El anfitrión puede usar el teléfono de un invitado para escribirle desde su propio WhatsApp con el enlace personal de su invitación: DOne arma el enlace de WhatsApp con el mensaje, pero no lo envía ni lee la conversación; el envío lo hace el anfitrión desde su WhatsApp.\n");
    expect(policy("en-US")).toContain("### Within DOne\n- The host and the organizers the host authorizes see their guests and replies.\n- The host can use a guest's phone number to write to them from the host's own WhatsApp with the personal link to their invitation: DOne builds the WhatsApp link with the message, but does not send it or read the conversation; the host sends it from their own WhatsApp.\n");
  });

  it("PF-1 / PF-10 · the privacy policy says what happens when a guest writes to the host on WhatsApp (P-2, decision of 2026-12-06, W6-5)", () => {
    // W6-5 (`guestToHostMessage`): the hosts' published contact phone (`hostContact`, with consent) and DOne's greeting with the invitation's
    // title; a plain wa.me link, no request to DOne. The line is its own item, right after the host → guest one, and quotes the button.
    const line = {
      "es-BO": "- Si el anfitrión publicó un teléfono de contacto en la invitación, el invitado puede tocar «Escribir por WhatsApp» para escribirle: DOne abre un chat de WhatsApp con ese número y un saludo con el título de la invitación, que el invitado puede cambiar; DOne no envía ese mensaje, no lo guarda ni registra que se tocó el botón.\n",
      "en-US": "- If the host published a contact phone number on the invitation, the guest can tap «Write on WhatsApp» to write to them: DOne opens a WhatsApp chat with that number and a greeting with the invitation's title, which the guest can change; DOne does not send that message, store it or record that the button was tapped.\n"
    } as const;
    for (const locale of ["es-BO", "en-US"] as const) {
      const t = createTranslator(locale);
      const policy = t("legal.privacy.sections.sharing.body");
      const hostToGuestEnd = locale === "es-BO" ? "el envío lo hace el anfitrión desde su WhatsApp.\n" : "the host sends it from their own WhatsApp.\n";
      expect(policy).toContain(`${hostToGuestEnd}${line[locale]}`);
      expect(line[locale]).toContain(`«${t("hostMessages.guestToHost.action")}»`);
    }
    // pt-BR has no legal texts of its own: a pt-BR reader gets the es-BO policy, line included.
    expect(createTranslator("pt-BR")("legal.privacy.sections.sharing.body")).toBe(createTranslator("es-BO")("legal.privacy.sections.sharing.body"));
  });

  it("L5 · marks the missing legal details and splits a text around them", async () => {
    const { legalPlaceholders, legalSegments } = await import("../src/index.js");
    expect(legalPlaceholders("Es [RAZÓN SOCIAL], NIT [NIT]. Escribe a [CORREO DE PRIVACIDAD] o a [NIT].")).toEqual(["[RAZÓN SOCIAL]", "[NIT]", "[CORREO DE PRIVACIDAD]"]);
    expect(legalPlaceholders("Una lista [no es un marcador] ni [Esto].")).toEqual([]);
    expect(legalSegments("Hola [NIT] fin")).toEqual([{ text: "Hola ", placeholder: false }, { text: "[NIT]", placeholder: true }, { text: " fin", placeholder: false }]);
  });

  it("L5 · only the company details are left as placeholders, the same in es-BO and en-US; the contact mailboxes are real", async () => {
    const { LEGAL_DOCUMENTS, legalPlaceholders } = await import("../src/index.js");
    const bodies = (locale: "es-BO" | "en-US"): string => {
      const t = createTranslator(locale);
      return Object.entries(LEGAL_DOCUMENTS).flatMap(([document, { sections }]) => sections.map((section) => t(`legal.${document}.sections.${section}.body`))).join("\n");
    };
    for (const locale of ["es-BO", "en-US"] as const) {
      expect([...new Set(legalPlaceholders(bodies(locale)))].sort()).toEqual(["[DOMICILIO]", "[NIT]", "[RAZÓN SOCIAL]"]);
      expect(bodies(locale)).toMatch(/privacidad@doneapp\.events/);
      expect(bodies(locale)).toMatch(/contacto@doneapp\.events/);
    }
  });

  it("L5 · release gate: TEST accepts the placeholders, production fails while one is left, and no channel accepts a draft version", async () => {
    const { legalReleaseProblems } = await import("../src/index.js");
    const es = createTranslator("es-BO");
    expect(legalReleaseProblems(es, "test")).toEqual([]);
    expect(legalReleaseProblems(es, "production")).toEqual(["legal texts still have placeholders: [RAZÓN SOCIAL], [NIT], [DOMICILIO]"]);
    const filled = (key: string): string => es(key).replaceAll("[RAZÓN SOCIAL]", "Ejemplo S.R.L.").replaceAll("[NIT]", "123").replaceAll("[DOMICILIO]", "La Paz");
    expect(legalReleaseProblems(filled, "production")).toEqual([]);
    const draft = (key: string): string => key === "legal.version" ? "2026-12-01-borrador" : filled(key);
    expect(legalReleaseProblems(draft, "test")).toHaveLength(1);
    expect(legalReleaseProblems(draft, "production")).toHaveLength(1);
  });

  it("L5 · the privacy policy covers every subject the product needs, with tú and never voseo", async () => {
    const { LEGAL_DOCUMENTS } = await import("../src/index.js");
    const t = createTranslator("es-BO");
    const privacy = LEGAL_DOCUMENTS.privacy.sections.map((section) => `${t(`legal.privacy.sections.${section}.heading`)}\n${t(`legal.privacy.sections.${section}.body`)}`).join("\n");
    for (const subject of [/Contabo/, /Francia/, /Resend/, /OpenStreetMap/, /motor de código abierto instalado en nuestro propio servidor/, /artículo 21/, /artículo 130/, /RGPD/, /18 años/, /cookies/i, /90 días/]) expect(privacy).toMatch(subject);
    const terms = t("legal.terms.sections.consumer.body") + t("legal.terms.sections.law.body");
    for (const subject of [/Ley 453/, /Ley 164/, /Código de Comercio/]) expect(terms).toMatch(subject);
    // Only the database dumps are encrypted with our own key (age); the MinIO mirror of photos and KYP documents is not (rsvp-backup.sh).
    expect(privacy).toMatch(/documentos de verificación de proveedores/);
    expect(privacy).not.toMatch(/no puede leerla/);
    // No re-acceptance flow exists yet (PATCH /users/me rejects termsVersion): the texts must not promise one.
    expect(privacy + t("legal.terms.sections.changes.body")).not.toMatch(/aceptarla otra vez|aceptarlo otra vez/);
    // Voseo forms that must never appear (tú: puedes, tienes, escribe; never podés, tenés, escribí).
    expect(privacy + terms).not.toMatch(/\b(podés|tenés|querés|sabés|escribí|elegí|aceptás|vos)\b/i);
  });

  it.each(["es-BO", "en-US"] as const)("WCAG 2.5.3 · %s: the accessible name of each media button starts with the text the button shows", (locale) => {
    const t = createTranslator(locale);
    const title = "Vals de los novios";
    const pairs: ReadonlyArray<readonly [string, string]> = [
      ["celebration.media.playShort", "celebration.media.play"], ["celebration.media.pauseShort", "celebration.media.pause"],
      ["celebration.media.openVideo", "celebration.media.playVideo"], ["celebration.media.openMusic", "celebration.media.playMusic"], ["celebration.media.openMap", "celebration.media.showMap"],
      ["celebration.media.retryShort", "celebration.media.retry"]
    ];
    for (const [visible, name] of pairs) expect(t(name, { title }).toLowerCase().startsWith(t(visible).toLowerCase()), `${locale} ${name}`).toBe(true);
    // The MP3 button and the Spotify one do not show the same word: two "Listen" buttons side by side would not say which is which.
    expect(t("celebration.media.playShort")).not.toBe(t("celebration.media.openMusic"));
  });
});

describe("es-BO addresses the reader with tuteo, never voseo", () => {
  type Leaf = { readonly path: string; readonly text: string };
  const collect = (tree: Tree, prefix = ""): Leaf[] =>
    Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [{ path: `${prefix}${key}`, text: value }] : collect(value, `${prefix}${key}.`)));
  // Voseo stresses the last syllable of the verb («volvé», «confirmá», «elegí», «podés», «tenés»). The stems are the verbs the interface uses to talk to people.
  const VOSEO = new RegExp(`(?<![\\p{L}])(?:vos|sos)(?![\\p{L}])|(?<![\\p{L}])(?:volv|confirm|eleg|pod|ten|quer|sab|ven|and|hac|mir|dec|pon|escrib|toc|segu|busc|agreg|guard|revis|cre|compart|invit|sub|ingres|us|prob|llam|abr|cerr|cambi|descarg|carg|entr|sal|ped|resolv|reintent|contact|respond|complet|acept|rechaz|apret|presion|dej|quit|elimin|edit|copi|fij|marc|desmarc|escog|comenz|empez|pens|continu|prefer|compr|reserv|regal|cancel|ayud|sum|resta|mostr|ocult|public|envi|pag|avis|intent|esper|record|mant|recib|pas|encontr|verific|seleccion|escuch|fij|acord|compr)(?:á|é|í|ás|és|ís)(?![\\p{L}])`, "iu");
  // First-person preterites that share the stress («Ya entré», «las que recibí»): they speak of the writer, not to the reader.
  const FIRST_PERSON = new Set(["entré", "revisé", "dejé", "usé", "probé", "pedí", "salí", "subí", "abrí", "creé", "recibí", "compré", "olvidé", "cambié", "guardé", "envié", "pagué", "reservé", "regalé", "publiqué", "compartí", "cancelé", "ayudé"]);
  it("has no voseo form in any text", () => {
    const hits = collect(resources["es-BO"] as Tree).flatMap(({ path, text }) =>
      (text.match(new RegExp(VOSEO.source, "giu")) ?? []).filter((word) => !FIRST_PERSON.has(word.toLowerCase())).map((word) => `${path}: ${word}`));
    expect(hits).toEqual([]);
  });
  it("the detector does catch the forms that once slipped in", () => {
    for (const sample of ["volvé a tu respuesta", "confirmá que asistirás", "elegí un regalo", "si volvés a asistir", "podés cambiarlo", "tenés que elegir", "avisá si cambia", "vos sabés"]) expect(VOSEO.test(sample)).toBe(true);
    for (const sample of ["vuelve a tu respuesta", "confirma que asistirás", "elige un regalo", "podrás cambiarlo", "está aquí", "después"]) expect(VOSEO.test(sample)).toBe(false);
  });
});

describe("R5 · WCAG 2.5.3 on the guest's gift card", () => {
  it.each(["es-BO", "en-US"] as const)("%s: the accessible name of each card button contains the text the button shows", (locale) => {
    const t = createTranslator(locale);
    const title = "Vajilla de porcelana";
    const pairs: ReadonlyArray<readonly [string, string]> = [
      ["gifts.guest.reserve", "gifts.guest.reserveFor"], ["gifts.guest.group.start", "gifts.guest.group.startFor"], ["gifts.guest.group.join", "gifts.guest.group.joinFor"],
      ["gifts.guest.group.leave", "gifts.guest.group.leaveFor"], ["gifts.guest.mine.cancel", "gifts.guest.mine.cancelFor"], ["gifts.guest.prompt.yes", "gifts.guest.prompt.yesFor"],
      ["gifts.guest.prompt.later", "gifts.guest.prompt.laterFor"], ["gifts.guest.prompt.no", "gifts.guest.prompt.noFor"], ["gifts.guest.prompt.ack", "gifts.guest.prompt.ackFor"]
    ];
    for (const [visible, name] of pairs) expect(new RegExp(`(^|[^\\p{L}])${t(visible).replace(/[.:]$/, "")}([^\\p{L}]|$)`, "iu").test(t(name, { title })), `${locale} ${name}`).toBe(true);
  });
});

describe("R7 · WCAG 2.5.3 on the host's unavailable-gift controls", () => {
  it.each(["es-BO", "en-US"] as const)("%s: the accessible name of each control contains, in order, the text the control shows", (locale) => {
    const t = createTranslator(locale);
    const params = { title: "Vajilla dorada", old: "Vajilla dorada", new: "Vajilla azul" };
    const pairs: ReadonlyArray<readonly [string, string]> = [
      ["gifts.host.remove.action", "gifts.host.remove.actionFor"], ["gifts.host.replacements.open", "gifts.host.replacements.openLabel"],
      ["gifts.host.replacements.close", "gifts.host.replacements.closeLabel"], ["gifts.host.replacements.swap", "gifts.host.replacements.swapLabel"]
    ];
    for (const [visible, name] of pairs) expect(t(name, params).toLowerCase().includes(t(visible).toLowerCase()), `${locale} ${name}`).toBe(true);
  });
});

describe("W6-5 · WCAG 2.5.3 on the guest's «Escribir por WhatsApp» (axe label-content-name-mismatch in the W6 harness)", () => {
  it.each(["es-BO", "en-US", "pt-BR"] as const)("%s: the name with the hosts contains, in order, the words the button shows", (locale) => {
    const t = createTranslator(locale);
    const name = t("hostMessages.guestToHost.actionFor", { hosts: "Ana y Luis" });
    expect(name.toLowerCase().startsWith(t("hostMessages.guestToHost.action").toLowerCase()), `${locale}: ${name}`).toBe(true);
    expect(name).toContain("Ana y Luis");
  });
});

describe("portal.errors.state · the titles of a whole section that failed", () => {
  // `PortalErrorState` composes `portal.errors.state.<kind>` at run time, so the type system cannot see a missing key: it would show the raw key.
  it.each(["es-BO", "en-US"] as const)("%s: every title the portal can ask for resolves to text, never to the key", (locale) => {
    const t = createTranslator(locale);
    for (const kind of ["network", "server", "storage", "unavailable"]) {
      const key = `portal.errors.state.${kind}`;
      const text = t(key as never);
      expect(text, `${locale} ${key}`).not.toBe(key);
      expect(text.trim().length, `${locale} ${key}`).toBeGreaterThan(0);
    }
  });
});
