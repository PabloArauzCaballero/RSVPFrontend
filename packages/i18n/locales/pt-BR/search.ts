import type { DeepStrings } from "../types.js";
import type { searchEsBO } from "../es-BO/search.js";

/**
 * V68 · Busca de fornecedores por proximidade (F24 REQ-04). Faz parte do diretório público, que um convidado lê em português: sem este
 * arquivo o filtro de raio saía em espanhol no meio de uma página em português.
 */
export const searchPtBR: DeepStrings<typeof searchEsBO> = {
  radius: "Raio perto de mim",
  radiusOption: "{{km}} km",
  nearMe: {
    use: "Usar minha localização",
    locating: "Buscando sua localização…",
    denied: "Não conseguimos obter sua localização. Escolha uma cidade para continuar.",
    active: "Mostrando fornecedores a menos de {{km}} km de você.",
    clear: "Remover localização"
  }
};
