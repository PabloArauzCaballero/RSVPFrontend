import { useEffect, useState } from "react";
import * as Font from "expo-font";
import { catalogueFamilyName, catalogueStylesheetUrl, fontFileFromCss } from "./catalogue-fonts-model";

/** One load per family for the life of the app, shared by every sample that shows it. */
const loads = new Map<string, Promise<boolean>>();

function load(familyId: string): Promise<boolean> {
  const known = loads.get(familyId);
  if (known) return known;
  const started = (async () => {
    const sheet = catalogueStylesheetUrl(familyId);
    if (!sheet) return false;
    const response = await fetch(sheet);
    if (!response.ok) return false;
    const file = fontFileFromCss(await response.text());
    if (!file) return false;
    await Font.loadAsync({ [catalogueFamilyName(familyId)]: { uri: file } });
    return true;
  })().catch(() => false);
  loads.set(familyId, started);
  return started;
}

/**
 * iOS and Android: the family a sample is drawn with, once its file is on the device. Until then (or if it never loads: no
 * connection) it is undefined and the sample keeps the app's face; its name still says which family it is.
 */
export function useCatalogueFont(familyId: string): string | undefined {
  const name = catalogueFamilyName(familyId);
  const [ready, setReady] = useState(() => Font.isLoaded(name));
  useEffect(() => {
    if (ready) return undefined;
    let live = true;
    void load(familyId).then((done) => { if (live && done) setReady(true); });
    return () => { live = false; };
  }, [familyId, ready]);
  return ready ? name : undefined;
}
