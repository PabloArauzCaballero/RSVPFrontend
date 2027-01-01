// One static import per file so Metro bundles exactly these 40 images (a computed require is not bundled).
// P2 «Proveedores para tu evento»: the host's own copy of the category art map, so the host app does not depend on the guest marketplace screens
// (lane P3 removes those). Same files (assets/marketplace/v1, the 176 px renditions of apps/seo-web/public/marketplace/v1).
import type { ImageSourcePropType } from "react-native";
import weddingPlannersLight from "../../../assets/marketplace/v1/wedding-planners-light-176.webp";
import weddingPlannersDark from "../../../assets/marketplace/v1/wedding-planners-dark-176.webp";
import salonesLight from "../../../assets/marketplace/v1/salones-light-176.webp";
import salonesDark from "../../../assets/marketplace/v1/salones-dark-176.webp";
import cateringLight from "../../../assets/marketplace/v1/catering-light-176.webp";
import cateringDark from "../../../assets/marketplace/v1/catering-dark-176.webp";
import fotografiaLight from "../../../assets/marketplace/v1/fotografia-light-176.webp";
import fotografiaDark from "../../../assets/marketplace/v1/fotografia-dark-176.webp";
import musicaLight from "../../../assets/marketplace/v1/musica-light-176.webp";
import musicaDark from "../../../assets/marketplace/v1/musica-dark-176.webp";
import decoracionLight from "../../../assets/marketplace/v1/decoracion-light-176.webp";
import decoracionDark from "../../../assets/marketplace/v1/decoracion-dark-176.webp";
import pastryLight from "../../../assets/marketplace/v1/pastry-light-176.webp";
import pastryDark from "../../../assets/marketplace/v1/pastry-dark-176.webp";
import flowersLight from "../../../assets/marketplace/v1/flowers-light-176.webp";
import flowersDark from "../../../assets/marketplace/v1/flowers-dark-176.webp";
import maquillajeLight from "../../../assets/marketplace/v1/maquillaje-light-176.webp";
import maquillajeDark from "../../../assets/marketplace/v1/maquillaje-dark-176.webp";
import vestidosYTrajesLight from "../../../assets/marketplace/v1/vestidos-y-trajes-light-176.webp";
import vestidosYTrajesDark from "../../../assets/marketplace/v1/vestidos-y-trajes-dark-176.webp";
import jewelryLight from "../../../assets/marketplace/v1/jewelry-light-176.webp";
import jewelryDark from "../../../assets/marketplace/v1/jewelry-dark-176.webp";
import invitacionesLight from "../../../assets/marketplace/v1/invitaciones-light-176.webp";
import invitacionesDark from "../../../assets/marketplace/v1/invitaciones-dark-176.webp";
import alquilerParaEventosLight from "../../../assets/marketplace/v1/alquiler-para-eventos-light-176.webp";
import alquilerParaEventosDark from "../../../assets/marketplace/v1/alquiler-para-eventos-dark-176.webp";
import sonidoEIluminacionLight from "../../../assets/marketplace/v1/sonido-e-iluminacion-light-176.webp";
import sonidoEIluminacionDark from "../../../assets/marketplace/v1/sonido-e-iluminacion-dark-176.webp";
import bebidasYBarraLight from "../../../assets/marketplace/v1/bebidas-y-barra-light-176.webp";
import bebidasYBarraDark from "../../../assets/marketplace/v1/bebidas-y-barra-dark-176.webp";
import animacionYShowsLight from "../../../assets/marketplace/v1/animacion-y-shows-light-176.webp";
import animacionYShowsDark from "../../../assets/marketplace/v1/animacion-y-shows-dark-176.webp";
import recuerdosLight from "../../../assets/marketplace/v1/recuerdos-light-176.webp";
import recuerdosDark from "../../../assets/marketplace/v1/recuerdos-dark-176.webp";
import transporteLight from "../../../assets/marketplace/v1/transporte-light-176.webp";
import transporteDark from "../../../assets/marketplace/v1/transporte-dark-176.webp";
import hospedajeLight from "../../../assets/marketplace/v1/hospedaje-light-176.webp";
import hospedajeDark from "../../../assets/marketplace/v1/hospedaje-dark-176.webp";
import lunaDeMielLight from "../../../assets/marketplace/v1/luna-de-miel-light-176.webp";
import lunaDeMielDark from "../../../assets/marketplace/v1/luna-de-miel-dark-176.webp";

/** The 3D tile of each known category slug, light and dark; a category without art (one an admin created) has no entry and gets the monogram tile. */
const CATEGORY_ART: Readonly<Record<string, Readonly<Record<"light" | "dark", ImageSourcePropType>>>> = {
  "wedding-planners": { light: weddingPlannersLight, dark: weddingPlannersDark },
  salones: { light: salonesLight, dark: salonesDark },
  catering: { light: cateringLight, dark: cateringDark },
  fotografia: { light: fotografiaLight, dark: fotografiaDark },
  musica: { light: musicaLight, dark: musicaDark },
  decoracion: { light: decoracionLight, dark: decoracionDark },
  pastry: { light: pastryLight, dark: pastryDark },
  flowers: { light: flowersLight, dark: flowersDark },
  maquillaje: { light: maquillajeLight, dark: maquillajeDark },
  "vestidos-y-trajes": { light: vestidosYTrajesLight, dark: vestidosYTrajesDark },
  jewelry: { light: jewelryLight, dark: jewelryDark },
  invitaciones: { light: invitacionesLight, dark: invitacionesDark },
  "alquiler-para-eventos": { light: alquilerParaEventosLight, dark: alquilerParaEventosDark },
  "sonido-e-iluminacion": { light: sonidoEIluminacionLight, dark: sonidoEIluminacionDark },
  "bebidas-y-barra": { light: bebidasYBarraLight, dark: bebidasYBarraDark },
  "animacion-y-shows": { light: animacionYShowsLight, dark: animacionYShowsDark },
  recuerdos: { light: recuerdosLight, dark: recuerdosDark },
  transporte: { light: transporteLight, dark: transporteDark },
  hospedaje: { light: hospedajeLight, dark: hospedajeDark },
  "luna-de-miel": { light: lunaDeMielLight, dark: lunaDeMielDark },
};

/** The tile of a category slug in the scheme on screen; undefined for a slug without art. */
export const categoryArt = (slug: string, scheme: "light" | "dark"): ImageSourcePropType | undefined => (Object.hasOwn(CATEGORY_ART, slug) ? CATEGORY_ART[slug]?.[scheme] : undefined);
/** Slugs that have art (the test checks each file exists). */
export const CATEGORY_ART_SLUGS: readonly string[] = Object.keys(CATEGORY_ART);

/** Logical size the tile is drawn at (points); the file is 176 px (exact at 2x). */
export const CATEGORY_TILE_SIZE = 72;
