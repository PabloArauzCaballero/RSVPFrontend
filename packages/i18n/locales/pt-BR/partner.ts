import type { DeepStrings } from "../types.js";
import type { partnerEsBO } from "../es-BO/partner.js";

/**
 * V35 · A página de erro do redirecionador `/r/{listingId}`: quem chega por ela é um convidado (presentes, mercado), então lê no idioma do
 * navegador, português incluído. O resto do microsite do fornecedor não é oferecido em pt-BR e continua em es-BO.
 */
export const partnerRedirectPtBR: DeepStrings<typeof partnerEsBO.redirect> = {
  back: "Voltar",
  invalid: { title: "Este link não é válido", body: "Não conseguimos ler o link do fornecedor. Volte para a página anterior e tente de novo." },
  "not-found": { title: "Este fornecedor não está mais disponível", body: "O link não corresponde a um fornecedor ativo, ou esse meio de contato não está mais habilitado." },
  unavailable: { title: "Não conseguimos abrir o link", body: "O serviço de fornecedores não está respondendo agora. Nada foi perdido: volte e tente de novo em alguns minutos." }
};
