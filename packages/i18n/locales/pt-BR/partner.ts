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

/**
 * W5-6 e W5-3 (plano WhatsApp 04-12): um convidado em pt-BR escreve ao fornecedor a partir da lista de presentes. Os rótulos dos destinos e a
 * escolha da mensagem são lidos por ele, então vão em português de verdade, tipados chave por chave contra o es-BO.
 */
export const partnerDestinationPtBR: DeepStrings<typeof partnerEsBO.destination> = {
  WHATSAPP: "Escrever pelo WhatsApp",
  PHONE: "Ligar",
  EMAIL: "Enviar e-mail",
  INSTAGRAM: "Ver Instagram",
  OFFICIAL_SITE: "Visitar o site",
  LANDING: "Ver a página",
  PRODUCT_PAGE: "Ver o produto na loja"
};

export const partnerContactPtBR: DeepStrings<typeof partnerEsBO.contactMessage> = {
  fromProvider: "Do fornecedor",
  providerDefault: "Mensagem do fornecedor",
  openedNote: "A DOne não tem como saber se a mensagem foi enviada. Se o WhatsApp não abriu, copie a mensagem e tente de novo.",
  failedNote: "Copie a mensagem e tente de novo. Se continuar sem abrir, use outro meio de contato do fornecedor.",
  openFailed: "Não conseguimos abrir o link. Verifique sua conexão e tente de novo.",
  previewLimit: "No WhatsApp, a mensagem também cita a versão que você escolheu."
};
