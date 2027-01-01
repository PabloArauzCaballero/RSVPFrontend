import { useEffect, useState } from "react";
import * as Font from "expo-font";
import { catalogueFamilyName, createCatalogueLoader } from "./catalogue-fonts-model";

const load = createCatalogueLoader({
  fetchText: async (url) => { const response = await fetch(url); return response.ok ? response.text() : null; },
  register: (family, file) => Font.loadAsync({ [family]: { uri: file } })
});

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
