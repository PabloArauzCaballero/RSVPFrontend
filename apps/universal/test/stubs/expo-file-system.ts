/**
 * Test stub of expo-file-system (the real package needs the native module). Files live in memory: a test reads what the app wrote in
 * `written`, and sets what the Android folder picker does with `folderPick` (a folder, the person closing it, or a failure).
 */
export const written = new Map<string, string>();
export const folderPick: { next: "folder" | "cancel" | "fail" } = { next: "folder" };

export class File {
  readonly uri: string;
  constructor(...parts: (string | File | Directory)[]) { this.uri = parts.map((part) => (typeof part === "string" ? part : part.uri)).join("/"); }
  create(): void { written.set(this.uri, ""); }
  write(content: string): void { written.set(this.uri, content); }
}

export class Directory {
  readonly uri: string;
  constructor(uri: string) { this.uri = uri; }
  createFile(name: string): File { return new File(this, name); }
  static async pickDirectoryAsync(): Promise<Directory> {
    if (folderPick.next === "cancel") throw Object.assign(new Error("The file picker was cancelled by the user"), { code: "ERR_PICKER_CANCELLED" });
    if (folderPick.next === "fail") throw new Error("no folder");
    return new Directory("content://downloads");
  }
}

export const Paths = { cache: new Directory("file:///cache") };
