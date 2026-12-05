import { Platform, Share } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";

/**
 * Native CSV files (V46, V47). Importing opens the system file picker; exporting writes a real `.csv` file first and then hands that file
 * to the phone: iOS shares it (Archivos, AirDrop, WhatsApp, correo), Android saves it in the folder the person chooses. The old version
 * shared the CSV as message text while the screen said «Archivo … listo» (PF-2).
 * `expo-file-system` is already in every binary through `expo`/`expo-asset`, so this needs no new native build.
 */
export const canPickTextFile = true;

/** CSV files come with different types depending on the app that made them (Numbers, Excel, Google Sheets, a file manager). */
export const CSV_PICK_TYPES = ["text/csv", "text/comma-separated-values", "application/csv", "text/plain", "application/vnd.ms-excel"];

/**
 * The file chosen in the system picker. `text` is null when the file is over `maxBytes`: its size is looked at first and a file that big is
 * never loaded into memory. Read with expo-file-system (`File.text()`): `fetch("file://…")` is not reliable on Android.
 */
export type PickedTextFile = { readonly name: string; readonly size: number; readonly text: string | null };

export async function pickTextFile(maxBytes: number): Promise<PickedTextFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: CSV_PICK_TYPES, copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  const size = asset.size ?? file.size;
  if (size > maxBytes) return { name: asset.name, size, text: null };
  return { name: asset.name, size, text: await file.text() };
}

/**
 * `downloaded` (web), `shared` (the iPhone's share sheet sent the file somewhere), `saved` (Android wrote it in the chosen folder),
 * `dismissed` (the sheet or the folder picker closed without choosing: nothing was saved or sent) or `failed`.
 */
export type SaveOutcome = "downloaded" | "shared" | "saved" | "dismissed" | "failed";
/** UTF-8 BOM so Excel reads accents correctly, as in the web download. */
const BOM = "\uFEFF";
const CSV_TYPE = "text/csv";
/** What expo-modules reports when the person closes the Android folder picker (`PickerCancelledException`). */
const PICKER_CANCELLED = "ERR_PICKER_CANCELLED";

export async function saveTextFile(name: string, text: string): Promise<SaveOutcome> {
  if (Platform.OS === "android") {
    let folder: Awaited<ReturnType<typeof Directory.pickDirectoryAsync>>;
    try { folder = await Directory.pickDirectoryAsync(); } catch (error) { return (error as { code?: string } | null)?.code === PICKER_CANCELLED ? "dismissed" : "failed"; }
    try {
      folder.createFile(name, CSV_TYPE).write(BOM + text);
      return "saved";
    } catch { return "failed"; }
  }
  try {
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    file.write(BOM + text);
    // iOS resolves also when the sheet is closed: only `sharedAction` means the file went somewhere.
    const result = await Share.share({ url: file.uri, title: name });
    return result.action === Share.dismissedAction ? "dismissed" : "shared";
  } catch { return "failed"; }
}
