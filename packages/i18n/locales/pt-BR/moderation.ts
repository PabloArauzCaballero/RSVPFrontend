import type { DeepStrings } from "../types.js";
import type { moderationEsBO } from "../es-BO/moderation.js";
/** Moderação (F7): só a denúncia pública, voltada ao convidado. */
export const moderationPtBR: DeepStrings<Omit<typeof moderationEsBO, "admin">> = {
  reasons: {
    SEXUAL_CONTENT: "Conteúdo sexual", VIOLENCE_OR_HATE: "Violência ou ódio", SCAM_OR_IMPERSONATION: "Golpe ou falsa identidade", COPYRIGHT: "Direitos autorais",
    PERSONAL_DATA: "Dados pessoais", SPAM: "Spam", OTHER: "Outro motivo"
  },
  report: {
    open: "Denunciar este convite", openMusic: "Denunciar a música", openMusicDescribed: "Denunciar a música deste convite",
    titlePage: "Denunciar este convite", titleMusic: "Denunciar a música",
    introPage: "Conte o que está acontecendo com este convite. Um moderador analisa cada denúncia. Não pedimos seus dados e não guardamos seu endereço.",
    introMusic: "Conte o que está acontecendo com a música deste convite. Só a música é analisada: o convite e as fotos continuam visíveis enquanto isso. Não pedimos seus dados e não guardamos seu endereço.",
    reasonPlaceholder: "Escolha um motivo", reason: "Motivo", comment: "Comentário", commentOptional: "opcional", commentRequiredHint: "obrigatório com este motivo", commentHelp: "Texto simples, até {{max}} caracteres.",
    counter: "{{count}} de {{max}}", send: "Enviar denúncia", sending: "Enviando…", cancel: "Cancelar", close: "Fechar",
    doneTitle: "Recebemos sua denúncia", doneBody: "Obrigado por avisar. Um moderador vai analisá-la.",
    errors: {
      reasonRequired: "Escolha um motivo.", commentRequired: "Com este motivo, conte no comentário o que está acontecendo.", commentTooLong: "O comentário pode ter até {{max}} caracteres.",
      invalidText: "O comentário tem caracteres que não podemos aceitar. Remova os símbolos estranhos e tente de novo.",
      notFound: "Este convite não está mais disponível, então não é preciso denunciá-lo.", elementGone: "Este convite não tem mais essa música.",
      tooMany: "Foram enviadas denúncias demais da sua conexão. Tente de novo em {{minutes}} min.", tooManyLater: "Foram enviadas denúncias demais da sua conexão. Tente de novo mais tarde.",
      offline: "Não conseguimos enviar a denúncia. Verifique sua conexão e tente de novo. Seu texto continua aqui.", generic: "Não conseguimos enviar a denúncia. Tente de novo. Seu texto continua aqui."
    }
  }
};
