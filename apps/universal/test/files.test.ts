import { afterEach, describe, expect, it, vi } from "vitest";
import { folderPick, reads, written } from "./stubs/expo-file-system";

const share = vi.hoisted(() => vi.fn());
const platform = vi.hoisted(() => ({ OS: "ios" as "ios" | "android" }));
const picked = vi.hoisted(() => vi.fn());
vi.mock("react-native", () => ({ Platform: platform, Share: { share, sharedAction: "sharedAction", dismissedAction: "dismissedAction" } }));
vi.mock("expo-document-picker", () => ({ getDocumentAsync: picked }));

afterEach(() => { vi.restoreAllMocks(); share.mockReset(); picked.mockReset(); written.clear(); reads.length = 0; folderPick.next = "folder"; platform.OS = "ios"; vi.unstubAllGlobals(); });

/** V47 · the phone gets a real .csv file, never the CSV pasted as the text of a message while the screen says «Archivo … listo» (PF-2). */
describe("saveTextFile on the iPhone (V47 · a real file through the share sheet)", () => {
  it("writes the file with one byte order mark and shares the file itself, not its text", async () => {
    const { saveTextFile } = await import("../src/platform/files");
    share.mockResolvedValueOnce({ action: "sharedAction" });
    expect(await saveTextFile("leads-2026-11.csv", "a,b")).toBe("shared");
    expect(written.get("file:///cache/leads-2026-11.csv")).toBe("\uFEFFa,b");
    expect(share).toHaveBeenCalledWith({ url: "file:///cache/leads-2026-11.csv", title: "leads-2026-11.csv" });
    expect(share.mock.calls[0]?.[0]).not.toHaveProperty("message");
  });
  it("a sheet closed without choosing is dismissed, not shared, so no screen announces a file that went nowhere", async () => {
    const { saveTextFile } = await import("../src/platform/files");
    share.mockResolvedValueOnce({ action: "dismissedAction" });
    expect(await saveTextFile("leads.csv", "a")).toBe("dismissed");
  });
  it("a failure of the sheet is failed", async () => {
    const { saveTextFile } = await import("../src/platform/files");
    share.mockRejectedValueOnce(new Error("no sheet"));
    expect(await saveTextFile("leads.csv", "a")).toBe("failed");
  });
});

describe("saveTextFile on Android (V47 · saved in the folder the person chooses)", () => {
  it("creates the .csv in the chosen folder and says saved", async () => {
    platform.OS = "android";
    const { saveTextFile } = await import("../src/platform/files");
    expect(await saveTextFile("rsvp.csv", "x")).toBe("saved");
    expect(written.get("content://downloads/rsvp.csv")).toBe("\uFEFFx");
    expect(share).not.toHaveBeenCalled();
  });
  it("closing the folder picker is dismissed and writes nothing; any other failure is failed", async () => {
    platform.OS = "android";
    const { saveTextFile } = await import("../src/platform/files");
    folderPick.next = "cancel";
    expect(await saveTextFile("rsvp.csv", "x")).toBe("dismissed");
    folderPick.next = "fail";
    expect(await saveTextFile("rsvp.csv", "x")).toBe("failed");
    expect(written.size).toBe(0);
  });
});

/** V46 · on the iPhone the host chooses the CSV with the system file picker; pasting text is no longer the only way in. */
describe("pickTextFile on the phone (V46 · the system file picker)", () => {
  it("offers the picker and reads the chosen CSV with expo-file-system (never fetch of a file:// address), with its name", async () => {
    const files = await import("../src/platform/files");
    expect(files.canPickTextFile).toBe(true);
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    written.set("file:///cache/lista.csv", "name,email\nAna,ana@x.co");
    picked.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///cache/lista.csv", name: "lista.csv", size: 24 }] });
    expect(await files.pickTextFile(1_000_000)).toEqual({ name: "lista.csv", size: 24, text: "name,email\nAna,ana@x.co" });
    expect(reads).toEqual(["file:///cache/lista.csv"]);
    expect(fetched).not.toHaveBeenCalled();
    expect(picked).toHaveBeenCalledWith(expect.objectContaining({ type: expect.arrayContaining(["text/csv", "text/comma-separated-values"]), copyToCacheDirectory: true, multiple: false }));
  });
  it("a file over the limit is refused by its size before it is read: its content is never loaded", async () => {
    const { pickTextFile } = await import("../src/platform/files");
    written.set("file:///cache/grande.csv", "x");
    picked.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///cache/grande.csv", name: "grande.csv", size: 2_000_000 }] });
    expect(await pickTextFile(1_000_000)).toEqual({ name: "grande.csv", size: 2_000_000, text: null });
    expect(reads).toEqual([]);
  });
  it("when the picker gives no size, the size comes from the file itself, still before reading it", async () => {
    const { pickTextFile } = await import("../src/platform/files");
    written.set("file:///cache/sin-tamano.csv", "a,b,c");
    picked.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///cache/sin-tamano.csv", name: "sin-tamano.csv" }] });
    expect(await pickTextFile(4)).toEqual({ name: "sin-tamano.csv", size: 5, text: null });
    expect(reads).toEqual([]);
    picked.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///cache/sin-tamano.csv", name: "sin-tamano.csv" }] });
    expect(await pickTextFile(5)).toEqual({ name: "sin-tamano.csv", size: 5, text: "a,b,c" });
  });
  it("a picker closed without a file is null", async () => {
    const { pickTextFile } = await import("../src/platform/files");
    picked.mockResolvedValueOnce({ canceled: true, assets: null });
    expect(await pickTextFile(1_000_000)).toBeNull();
  });
});

describe("saveTextFile on the web (m3 · one byte order mark, the name and the type)", () => {
  it("downloads a UTF-8 text/csv Blob that starts with exactly one U+FEFF and keeps the text as is", async () => {
    const { saveTextFile } = await import("../src/platform/files.web");
    const blobs: Blob[] = [];
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (blob: Blob) => { blobs.push(blob); return "blob:test"; }, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const names: string[] = [];
    const original = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => { const node = original(tag); if (tag === "a") Object.defineProperty(node, "download", { set: (value: string) => names.push(value), get: () => names.at(-1) ?? "" }); return node; });
    expect(await saveTextFile("leads-2026-11.csv", "título,válidos\n")).toBe("downloaded");
    expect(click).toHaveBeenCalledTimes(1);
    expect(names).toEqual(["leads-2026-11.csv"]);
    expect(blobs[0]?.type).toBe("text/csv;charset=utf-8");
    const bytes = await new Promise<Uint8Array>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blobs[0]!);
    });
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // exactly one U+FEFF in UTF-8
    expect([...bytes.slice(3, 6)]).not.toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes.slice(3))).toBe("título,válidos\n");
    vi.unstubAllGlobals();
  });
});
