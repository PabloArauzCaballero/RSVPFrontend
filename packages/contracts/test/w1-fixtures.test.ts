import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

// Plan WhatsApp 04-12 (W1-4): the parity fixture of `@rsvp/platform-whatsapp` is pinned like a spec (backend.lock.json `fixtures`).
const root = join(__dirname, "..");
const lock = JSON.parse(readFileSync(join(root, "backend.lock.json"), "utf8")) as {
  ref: string; path: string; fixtures: Record<string, { path: string; version: number; sha256: string }>;
};
const NAME = "platform-whatsapp.parity.v1";
const isolated = Object.fromEntries(Object.entries(process.env).filter(([key]) => !["RSVP_BACKEND_REPO", "RSVP_BACKEND_TOKEN", "GH_TOKEN", "GITHUB_TOKEN"].includes(key)));
const run = (cwd: string, args: string[], env: NodeJS.ProcessEnv = isolated) => {
  try { return { status: 0, out: execFileSync("node", ["scripts/generate.mjs", ...args], { cwd, stdio: "pipe", env }).toString() }; }
  catch (error) { const e = error as { status?: number; stdout?: Buffer; stderr?: Buffer }; return { status: e.status ?? 1, out: `${String(e.stdout)}${String(e.stderr)}` }; }
};
function copyPackage() {
  const dir = mkdtempSync(join(root, ".tmp-w1-contracts-"));
  for (const entry of ["scripts", "specs", "fixtures", "src", "package.json", "backend.lock.json"]) cpSync(join(root, entry), join(dir, entry), { recursive: true });
  return dir;
}

describe("W1-4 · the WhatsApp parity fixture is a pinned copy of the backend", () => {
  it("is recorded in backend.lock.json with its backend path, version 1 and the sha256 of the vendored bytes", () => {
    const fixture = lock.fixtures[NAME];
    expect(fixture?.path).toBe("packages/platform-whatsapp/fixtures/parity.v1.json");
    expect(fixture?.version).toBe(1);
    const bytes = readFileSync(join(root, "fixtures", `${NAME}.json`));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(fixture?.sha256);
    expect(run(root, ["--check"]).out).toContain(`verified 1 fixtures: ${NAME}`);
  }, 60_000);

  it("negative: a hand-edited fixture fails --check", () => {
    const dir = copyPackage();
    try {
      const file = join(dir, "fixtures", `${NAME}.json`);
      writeFileSync(file, readFileSync(file, "utf8").replace("Tortas Dulce", "Tortas Dulces"));
      const result = run(dir, ["--check"]);
      expect(result.status).not.toBe(0);
      expect(result.out).toContain(`fixtures/${NAME}.json differs from`);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 60_000);

  it("negative: a missing fixture or a lock without it fails --check", () => {
    const dir = copyPackage();
    try {
      rmSync(join(dir, "fixtures", `${NAME}.json`));
      expect(run(dir, ["--check"]).out).toContain(`fixtures/ holds [] but generate.mjs copies [${NAME}]`);
      cpSync(join(root, "fixtures"), join(dir, "fixtures"), { recursive: true });
      const { fixtures: _dropped, ...withoutFixtures } = lock;
      writeFileSync(join(dir, "backend.lock.json"), JSON.stringify(withoutFixtures, null, 2));
      const result = run(dir, ["--check"]);
      expect(result.status).not.toBe(0);
      expect(result.out).toContain(`backend.lock.json pins fixtures [] but generate.mjs copies [${NAME}]`);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 60_000);

  it("negative: --verify-source fails when the backend commit has another fixture, or none", () => {
    const dir = copyPackage();
    const repo = mkdtempSync(join(root, ".tmp-w1-backend-"));
    const git = (...args: string[]) => execFileSync("git", ["-C", repo, "-c", "user.email=ci@example.test", "-c", "user.name=ci", ...args], { stdio: "pipe" }).toString().trim();
    try {
      git("init", "-q");
      mkdirSync(join(repo, lock.path), { recursive: true });
      cpSync(join(root, "specs"), join(repo, lock.path), { recursive: true });
      git("add", "-A"); git("commit", "-q", "-m", "specs without the fixture");
      const withoutFixture = git("rev-parse", "HEAD");
      const target = join(repo, lock.fixtures[NAME]?.path ?? "");
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, readFileSync(join(root, "fixtures", `${NAME}.json`), "utf8").replace("Tortas Dulce", "Otra regla"));
      git("add", "-A"); git("commit", "-q", "-m", "another rule");
      const otherRule = git("rev-parse", "HEAD");
      const env = { ...isolated, RSVP_BACKEND_REPO: repo };
      writeFileSync(join(dir, "backend.lock.json"), JSON.stringify({ ...lock, ref: withoutFixture }, null, 2));
      const missing = run(dir, ["--verify-source"], env);
      expect(missing.status).not.toBe(0);
      expect(missing.out).toContain(`fixture ${NAME}: PabloArauzCaballero/RSVPBackend@${withoutFixture.slice(0, 12)} has no packages/platform-whatsapp/fixtures/parity.v1.json`);
      writeFileSync(join(dir, "backend.lock.json"), JSON.stringify({ ...lock, ref: otherRule }, null, 2));
      const drift = run(dir, ["--verify-source"], env);
      expect(drift.status).not.toBe(0);
      expect(drift.out).toContain(`fixture ${NAME}: backend.lock.json does not match`);
    } finally { rmSync(dir, { recursive: true, force: true }); rmSync(repo, { recursive: true, force: true }); }
  }, 60_000);
});
