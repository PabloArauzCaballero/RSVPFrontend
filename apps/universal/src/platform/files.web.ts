export const canPickTextFile = true;

/** Web: a hidden file input. Resolves null when the dialog closes without a file. */
export function pickTextFile(): Promise<{ readonly name: string; readonly text: string; readonly size: number } | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,text/csv";
    input.onchange = async () => {
      const file = input.files?.[0];
      resolve(file ? { name: file.name, size: file.size, text: await file.text() } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** Same outcomes as native (`files.ts`); the web only ever downloads or fails. */
export type SaveOutcome = "downloaded" | "shared" | "saved" | "dismissed" | "failed";
/** Web: a Blob download. UTF-8 BOM so Excel reads accents correctly. */
export async function saveTextFile(name: string, text: string): Promise<SaveOutcome> {
  try {
    const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return "downloaded";
  } catch { return "failed"; }
}
