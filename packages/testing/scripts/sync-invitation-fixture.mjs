// Regenerates packages/testing/src/fixtures/invitation-email.openapi.json from the published guest-rsvp OpenAPI.
//   RSVP_BACKEND_REPO=../RSVPBackend node packages/testing/scripts/sync-invitation-fixture.mjs [ref]   (default ref: origin/feat/invitaciones-por-correo)
// Until backend.lock.json carries guest-rsvp >= 1.15.0 the operations cannot be generated into @rsvp/contracts; this keeps the contract test honest.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { extractInvitationEmailSpec } from "../src/openapi-check.ts";

const repo = process.env.RSVP_BACKEND_REPO ?? "../RSVPBackend";
const ref = process.argv[2] ?? "origin/feat/invitaciones-por-correo";
const sha = execFileSync("git", ["-C", repo, "rev-parse", ref], { encoding: "utf8" }).trim();
const full = JSON.parse(execFileSync("git", ["-C", repo, "show", `${sha}:packages/contracts-openapi/specs/guest-rsvp.openapi.json`], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
const out = extractInvitationEmailSpec(full, `RSVPBackend ${ref} @ ${sha}, packages/contracts-openapi/specs/guest-rsvp.openapi.json`);
writeFileSync(fileURLToPath(new URL("../src/fixtures/invitation-email.openapi.json", import.meta.url)), `${JSON.stringify(out, null, 1)}\n`);
console.log(`fixture <- guest-rsvp ${full.info.version} @ ${sha}`);
