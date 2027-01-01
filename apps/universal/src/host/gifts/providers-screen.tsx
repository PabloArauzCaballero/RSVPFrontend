import type { ReactNode } from "react";
import type { ScreenProps } from "../gate";
import { CatalogScreen } from "./catalog-screen";

/** /regalos/proveedores: kept so old links still land somewhere useful. A provider is not an origin of gifts (A28), so it opens the product catalog. */
export function ProvidersScreen(props: ScreenProps): ReactNode {
  return <CatalogScreen {...props} />;
}
