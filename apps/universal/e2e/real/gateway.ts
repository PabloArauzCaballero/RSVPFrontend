import { createServer, request as httpRequest } from "node:http";
import { createContractMock, seedDemo } from "@rsvp/testing/contract-mock";
import { ALLOWED_HEADERS } from "@rsvp/testing/contract-server";

/**
 * Gateway for the real-backend e2e of the e-mail codes (decisions 13 and 15). Same shape as Kong in front of the services:
 *  - `/identity/*` goes to the REAL Identity service (IDENTITY_URL, default http://localhost:8080) with the prefix stripped;
 *  - everything else (celebrations, media, templates) is the contract mock, because the Celebration service that refuses an
 *    unverified publisher with 403 EMAIL_VERIFICATION_REQUIRED does not exist yet. That one refusal is simulated here from the
 *    `email_verified` claim of the REAL access token, and only for POST /celebrations/c-1/publish (one fixed draft celebration, `c-1`).
 * Never ships; started by `e2e/real/run.sh`.
 */
const PORT = Number(process.env["GATEWAY_PORT"] ?? 8000);
const IDENTITY = new URL(process.env["IDENTITY_URL"] ?? "http://localhost:8080");
const mock = createContractMock({ now: () => new Date() });
seedDemo(mock);

const claimsOf = (authorization: string | undefined): { email_verified?: boolean } => {
  try { return JSON.parse(Buffer.from((authorization ?? "").split(".")[1] ?? "", "base64url").toString("utf8")) as { email_verified?: boolean }; } catch { return {}; }
};

/** One draft celebration, ready to publish, for the publish screen. Publishing it flips `status`; nothing else of the Celebration service is imitated. */
const NOW = "2026-11-29T00:00:00Z";
const draft = {
  id: "c-1", slug: "ana-y-luis", ownerId: "u-host", organizationId: null, eventTypeCode: "WEDDING", status: "DRAFT", version: 3, defaultLocale: "es-BO", supportedLocales: ["es-BO", "en-US"], timeZone: "America/La_Paz", currency: "BOB",
  content: { title: "Ana y Luis", eventDate: "2026-12-19T23:00:00.000Z", venueName: "Salón Las Palmas", hosts: { BRIDE: "Ana", GROOM: "Luis" }, schedule: [{ id: "s1", title: "Ceremonia", startsAt: "2026-12-19T23:00:00.000Z" }] },
  translations: {}, settings: { giftReservationMode: "RESTRICTED", unregisteredRsvpMode: "RESTRICTED", extraCompanionMode: "RESTRICTED", externalGiftMode: "RESTRICTED", rsvpDeadline: null, partnerPriorityEnabled: false, settingsVersion: 1, effectiveFrom: NOW },
  templateId: null, collaborators: [], publishedAt: null, createdAt: NOW, updatedAt: NOW, access: "MANAGE",
  localTimes: { eventDate: { date: "2026-12-19", time: "19:00", timeZone: "America/La_Paz", utcOffset: "-04:00" } }
};
const WEDDING = { code: "WEDDING", locale: "es-BO", name: "Boda", description: "Ceremonia", hostRoles: [{ role: "BRIDE", label: "Novia" }, { role: "GROOM", label: "Novio" }], enabledSections: ["story", "schedule", "venues", "gallery", "dressCode", "faq", "recommendations", "rsvp"], requiredFieldsForPublish: ["title", "eventDate", "venueName", "hosts.BRIDE", "hosts.GROOM"], compatibleTemplateTags: ["wedding"] };
const publishRefusals: string[] = [];
/** REQUIRE_VERIFIED_EMAIL_FOR_PUBLISH of the simulated Celebration service; the e2e flips it with POST /__e2e/require?on=0|1. */
let requireVerified = true;
const stub = (method: string, path: string, verified: boolean | undefined, query = ""): { status: number; body: unknown } | null => {
  if (method === "GET" && path === "/celebrations/c-1") return { status: 200, body: draft };
  if (method === "GET" && path === "/celebrations/event-types") return { status: 200, body: { items: [WEDDING] } };
  if (method === "GET" && path === "/celebrations/c-1/publish-check") return { status: 200, body: { ready: true, missingFields: [], status: draft.status, version: draft.version } };
  if (method === "GET" && path === "/media/celebrations/c-1/assets") return { status: 200, body: { items: [] } };
  if (method === "GET" && path === "/celebrations/c-1/public-page") return { status: 200, body: { celebrationId: "c-1", status: draft.status, state: draft.status === "PUBLISHED" ? "LIVE" : "OFFLINE", version: draft.version, publicVersion: draft.status === "PUBLISHED" ? draft.version : null } };
  if (method === "POST" && path === "/celebrations/c-1/publish") {
    if (requireVerified && verified === false) { publishRefusals.push(new Date().toISOString()); return { status: 403, body: { type: "https://rsvp.local/problems/email-verification-required", title: "Verify your e-mail", status: 403, code: "EMAIL_VERIFICATION_REQUIRED" } }; }
    draft.status = "PUBLISHED"; draft.version += 1;
    return { status: 200, body: draft };
  }
  if (method === "POST" && path === "/__e2e/require") { requireVerified = new URLSearchParams(query).get("on") !== "0"; return { status: 204, body: undefined }; }
  if (method === "POST" && path === "/__e2e/reset") { draft.status = "DRAFT"; draft.version = 3; requireVerified = true; return { status: 204, body: undefined }; }
  if (method === "GET" && path === "/__e2e/state") return { status: 200, body: { status: draft.status, publishRefusals } };
  return null;
};

createServer((req, res) => {
  const origin = req.headers.origin ?? "*";
  const cors = { "access-control-allow-origin": origin, "access-control-allow-credentials": "true", "access-control-allow-headers": ALLOWED_HEADERS, "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS", "access-control-expose-headers": "x-correlation-id,retry-after" };
  if (req.method === "OPTIONS") { res.writeHead(204, cors).end(); return; }
  const url = req.url ?? "/";
  if (url.startsWith("/identity/")) {
    const upstream = httpRequest({ host: IDENTITY.hostname, port: IDENTITY.port, path: url.slice("/identity".length), method: req.method, headers: { ...req.headers, host: IDENTITY.host } }, (answer) => {
      res.writeHead(answer.statusCode ?? 502, { ...answer.headers, ...cors });
      answer.pipe(res);
    });
    upstream.on("error", () => { res.writeHead(502, cors).end(); });
    req.pipe(upstream);
    return;
  }
  const chunks: Buffer[] = [];
  req.on("data", (chunk: Buffer) => chunks.push(chunk));
  req.on("end", () => {
    const verified = claimsOf(req.headers.authorization).email_verified;
    const stubbed = stub(req.method ?? "GET", url.split("?")[0] ?? url, verified, url.split("?")[1] ?? "");
    if (stubbed) { res.writeHead(stubbed.status, { ...cors, "content-type": stubbed.status >= 400 ? "application/problem+json" : "application/json" }); res.end(stubbed.body === undefined ? undefined : JSON.stringify(stubbed.body)); return; }
    const text = Buffer.concat(chunks).toString("utf8");
    const headers: Record<string, string | undefined> = {};
    for (const [key, value] of Object.entries(req.headers)) headers[key] = Array.isArray(value) ? value.join(",") : value;
    const reply = mock.handle({ method: req.method ?? "GET", path: url, headers, body: text ? JSON.parse(text) : undefined });
    res.writeHead(reply.status, { ...cors, ...reply.headers });
    res.end(reply.body === undefined || reply.body === null ? undefined : JSON.stringify(reply.body));
  });
}).listen(PORT, () => console.warn(`gateway on ${PORT}`));
