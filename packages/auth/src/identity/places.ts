/**
 * E10 · The countries and cities a person can pick for their profile (and anywhere a city is asked), bundled with the app so the
 * picker works without network. Bolivia comes first and is the default (Identity's `UserProfile.DEFAULT_COUNTRY`). Codes are
 * ISO 3166-1 alpha-2, the value `PATCH /identity/users/me` takes as `country`; the city is saved as the text shown (the contract's
 * `city` is free text, 1–80 characters), so a city outside the list is still possible with «Otra».
 * City names are proper names and are not translated; the country names come from the i18n catalog (`places.countries.*`).
 */
export const DEFAULT_COUNTRY = "BO";

export const COUNTRY_CITIES = {
  // Bolivia: the nine departmental capitals and the other main cities.
  BO: ["La Paz", "El Alto", "Santa Cruz de la Sierra", "Cochabamba", "Sucre", "Oruro", "Potosí", "Tarija", "Trinidad", "Cobija",
    "Montero", "Warnes", "Quillacollo", "Sacaba", "Riberalta", "Yacuiba", "Guayaramerín", "Villazón", "Tupiza", "Uyuni", "Camiri",
    "Puerto Quijarro", "Puerto Suárez", "San Ignacio de Velasco", "Bermejo", "Villamontes", "Copacabana", "Coroico", "Samaipata", "Rurrenabaque"],
  AR: ["Buenos Aires", "Córdoba", "Rosario", "Mendoza", "La Plata", "San Miguel de Tucumán", "Mar del Plata", "Salta", "Santa Fe", "San Juan", "Neuquén", "Bariloche"],
  BR: ["São Paulo", "Rio de Janeiro", "Brasília", "Salvador", "Fortaleza", "Belo Horizonte", "Manaus", "Curitiba", "Recife", "Porto Alegre", "Florianópolis", "Corumbá"],
  CL: ["Santiago", "Valparaíso", "Viña del Mar", "Concepción", "Antofagasta", "La Serena", "Temuco", "Iquique", "Arica", "Puerto Montt", "Calama", "Rancagua"],
  CO: ["Bogotá", "Medellín", "Cali", "Barranquilla", "Cartagena", "Bucaramanga", "Pereira", "Santa Marta", "Manizales", "Cúcuta"],
  EC: ["Quito", "Guayaquil", "Cuenca", "Santo Domingo", "Ambato", "Manta", "Portoviejo", "Loja"],
  PY: ["Asunción", "Ciudad del Este", "Encarnación", "San Lorenzo", "Luque", "Capiatá", "Pedro Juan Caballero", "Concepción"],
  PE: ["Lima", "Arequipa", "Cusco", "Trujillo", "Chiclayo", "Piura", "Puno", "Tacna", "Iquitos", "Huancayo"],
  UY: ["Montevideo", "Punta del Este", "Salto", "Paysandú", "Maldonado", "Colonia del Sacramento"],
  VE: ["Caracas", "Maracaibo", "Valencia", "Barquisimeto", "Maracay", "Mérida"],
  MX: ["Ciudad de México", "Guadalajara", "Monterrey", "Puebla", "Tijuana", "Cancún", "Mérida", "Querétaro", "León", "Oaxaca"],
  US: ["Miami", "New York", "Los Angeles", "Washington", "Houston", "Chicago", "San Francisco", "Orlando", "Dallas", "Boston"],
  ES: ["Madrid", "Barcelona", "Valencia", "Sevilla", "Málaga", "Bilbao", "Zaragoza", "Palma"]
} as const satisfies Readonly<Record<string, readonly string[]>>;

export type PlaceCountry = keyof typeof COUNTRY_CITIES;
/** Bolivia first, then the rest in the order of the catalog (neighbours, then the rest of the region, then the US and Spain). */
export const PLACE_COUNTRIES = Object.keys(COUNTRY_CITIES) as readonly PlaceCountry[];

export const isPlaceCountry = (code: string): code is PlaceCountry => Object.prototype.hasOwnProperty.call(COUNTRY_CITIES, code);

/** The cities offered for a country; an unknown country offers none (only «Otra»). */
export const citiesOf = (country: string): readonly string[] => (isPlaceCountry(country) ? COUNTRY_CITIES[country] : []);

/**
 * Where a saved city sits in the picker: one of the list (`listed`), a city typed with «Otra» (`other`), or none. Matching ignores
 * case, accents and spaces around, so «santa cruz de la sierra» saved by hand is shown as the city of the list.
 */
export function placeChoice(country: string, city: string | null | undefined): { readonly kind: "none" } | { readonly kind: "listed"; readonly city: string } | { readonly kind: "other"; readonly city: string } {
  const text = (city ?? "").trim();
  if (!text) return { kind: "none" };
  const key = fold(text);
  const listed = citiesOf(country).find((name) => fold(name) === key);
  return listed ? { kind: "listed", city: listed } : { kind: "other", city: text };
}

const fold = (value: string): string => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
