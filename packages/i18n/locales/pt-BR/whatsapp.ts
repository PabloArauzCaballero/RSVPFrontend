import type { DeepStrings } from "../types.js";
import type { whatsappEsBO } from "../es-BO/whatsapp.js";

/** W1-6: escolher a mensagem, ver antes de abrir o WhatsApp e o plano B se ele não abrir. Tipado chave por chave contra `es-BO/whatsapp.ts`. */
export const whatsappPtBR: DeepStrings<typeof whatsappEsBO> = {
  word: "WhatsApp",
  picker: {
    title: "Escolha a mensagem",
    titleFor: "Mensagem para {{name}}",
    group: "Mensagens para escolher",
    own: "Suas mensagens",
    done: "Do DOne",
    defaultBadge: "Padrão",
    preview: "Assim vai ficar",
    previewHint: "É o texto escrito no WhatsApp. Você pode mudá-lo lá antes de enviar.",
    count: "{{count}}/{{max}}",
    countAnnounce: "{{count}} de {{max}} caracteres",
    edit: "Editar esta mensagem",
    editLabel: "Mensagem para este envio",
    editHelp: "A mudança vale só para este envio. O modelo continua igual.",
    editReset: "Voltar ao texto do modelo",
    empty: "Escreva uma mensagem antes de abrir o WhatsApp.",
    tooLong: "A mensagem tem {{count}} caracteres. Encurte para no máximo {{max}}.",
    loading: "Carregando as mensagens…",
    error: "Não conseguimos carregar as mensagens. Verifique sua conexão e tente de novo.",
    retry: "Tentar de novo",
    noTemplates: "Ainda não há mensagens para escolher."
  },
  open: {
    action: "Abrir o WhatsApp",
    actionFor: "Abrir o WhatsApp para escrever para {{name}}",
    hint: "Sai do DOne",
    opening: "Abrindo o WhatsApp…"
  },
  fallback: {
    openedTitle: "Aberto no WhatsApp",
    openedBody: "O DOne não tem como saber se a mensagem foi enviada. Se o WhatsApp não abriu, copie a mensagem e o número e escreva pelo WhatsApp.",
    failedTitle: "Não conseguimos abrir o WhatsApp",
    failedBody: "Copie a mensagem e o número e escreva pelo WhatsApp.",
    noPhone: "Copie a mensagem e escolha a conversa no WhatsApp.",
    message: "Mensagem",
    number: "Número",
    copyMessage: "Copiar mensagem",
    copyNumber: "Copiar número",
    copiedMessage: "Mensagem copiada",
    copiedNumber: "Número copiado",
    copyFailed: "Não foi possível copiar. Mantenha o texto pressionado para selecionar e copiar.",
    retry: "Abrir o WhatsApp de novo",
    close: "Fechar"
  }
};
