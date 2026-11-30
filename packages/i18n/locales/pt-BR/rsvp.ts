import type { DeepStrings } from "../types.js";
import type { rsvpEsBO } from "../es-BO/rsvp.js";
/** RSVP do convidado pelo link pessoal (F15 web, F21 app). Mesmo texto no Next.js e no Expo. */
export const rsvpPtBR: DeepStrings<typeof rsvpEsBO> = {
  page: { title: "Sua resposta" },
  status: { PENDING: "Sem resposta", CONFIRMED: "Você vai", DECLINED: "Você não vai" },
  /** Jornada do convidado no app e no site público (Persuade): convite, resposta e, se quiser, presente. O site público (seo-web) usa as mesmas chaves desde M21. */
  invite: {
    loading: "Abrindo seu convite…",
    hostedBy: "{{hosts}} convidam você",
    question: "Você vem com a gente?",
    lead: "Um toque para responder. Sem conta nem senha.",
    yes: "Eu vou", no: "Não posso", chooseOne: "Escolha uma opção para continuar.",
    companions: "Quantas pessoas vêm com você?", companionsAdd: "Adicionar um acompanhante", companionsRemove: "Remover um acompanhante", companionsCount: "{{count}} acompanhantes",
    companionsIncluded: "Incluídos no seu convite: {{count}}. Se pedir mais, quem convidou decide.",
    extrasOpen: "Adicionar uma restrição alimentar ou uma mensagem", extrasClose: "Ocultar restrição e mensagem",
    dietary: "Restrição alimentar (opcional)", dietaryHelp: "Alergias, vegetariano, sem glúten…", message: "Mensagem para quem convidou (opcional)",
    submitYes: "Confirmar que vou", submitNo: "Avisar que não posso", submitNone: "Enviar resposta", submitting: "Enviando…", save: "Salvar alterações", cancelEdit: "Deixar como está",
    deadlineOpen: "Você pode mudar sua resposta até {{date}} (horário de {{timeZone}}).", deadlineNone: "Você pode mudar sua resposta quando quiser.",
    countdown: "Faltam {{days}} d {{hours}} h {{minutes}} min", countdownLabel: "Tempo restante para responder",
    doneTitle: "Pronto, você está dentro.", doneBodyUntil: "Sua resposta foi registrada. Você pode mudá-la até {{date}}.", doneBodyAnytime: "Sua resposta foi registrada. Você pode mudá-la quando quiser.",
    declinedTitle: "Obrigado por avisar.", declinedBody: "Registramos que você não poderá vir. Se mudar de ideia, pode mudar sua resposta.",
    savedNote: "Alterações salvas.",
    giftsCta: "Ver a lista de presentes", giftsClosedHint: "A lista de presentes está fechada: não dá mais para reservar.", giftsHint: "Quer dar um presente? Reserve um com um toque.",
    againTitleYes: "Sua presença está confirmada", againTitleNo: "Registramos que você não poderá vir", edit: "Mudar minha resposta", editHint: "Você pode mudá-la até o prazo terminar.",
    summaryLabel: "Sua resposta", summaryCompanions: "Acompanhantes aprovados: {{count}}", summaryPending: "{{count}} aguardando aprovação: quem convidou decide", summaryDietary: "Restrição alimentar: {{value}}", summaryMessage: "Sua mensagem: {{value}}", summaryUpdated: "Atualizada em {{date}}",
    closedTitle: "O prazo para responder terminou", closedOn: "As respostas foram encerradas em {{date}} (horário de {{timeZone}}).", closedGeneric: "Quem convidou você encerrou as respostas.",
    closedHelp: "Não dá mais para mudar por aqui, mas quem convidou você pode ajudar.", contact: "Precisa mudar algo? Fale com {{hosts}}.", contactGeneric: "Precisa mudar algo? Fale com quem convidou você.", contactEmail: "E-mail:", contactPhone: "Telefone:", yourAnswer: "Sua última resposta:",
    invalidTitle: "Este link não funciona mais", invalidBody: "Talvez tenha expirado ou esteja incompleto. Nada de grave aconteceu.", invalidAction: "Peça um novo link a quem convidou você.",
    offlineTitle: "Sem conexão no momento", offlineBody: "Verifique sua internet e tente de novo.", unavailableTitle: "Não conseguimos abrir seu convite", unavailableBody: "Tente de novo em alguns minutos.", retry: "Tentar de novo", partnerTitle: "Abrindo o fornecedor", partnerBody: "Estamos levando você à página dele. Se não abrir, toque no botão.", partnerOpen: "Abrir o fornecedor",
    kept: "Sua resposta continua aqui.",
    errors: {
      summary: "Revise os campos marcados.", companions: "Digite um número a partir de 0.", tooLong: "Está longo demais.", required: "Falta este dado.", email: "Revise o e-mail: ele deve ser como nome@email.com.", consent: "Precisamos da sua permissão para salvar sua resposta.",
      offline: "Sem conexão no momento. Quando a internet voltar, tente de novo.", unavailable: "Não conseguimos enviar sua resposta agora. Tente de novo em alguns minutos.",
      rateLimited: "Foram muitas tentativas seguidas. Aguarde {{seconds}} s e tente de novo.", rateLimitedNoWait: "Foram muitas tentativas seguidas. Aguarde um momento e tente de novo.",
      rateLimitedMinutes: "Foram muitas tentativas. Você poderá tentar de novo em uns {{minutes}} min. Se for urgente, fale com quem convidou você.",
      restricted: "Não é mais possível responder com este link. Peça um novo a quem convidou você.",
      validation: "Alguns dados não foram aceitos. Revise e tente de novo.", conflict: "Sua resposta mudou enquanto você editava. Recarregue para ver a versão atual.", unknown: "Algo não saiu como esperado. Tente de novo."
    },
    open: {
      title: "Confirme que você vem", lead: "Este convite é aberto. Deixe seu nome e seu e-mail e você entra na lista.",
      name: "Seu nome", email: "Seu e-mail", emailHelp: "Só quem convidou você pode ver.", consent: "Aceito que meus anfitriões guardem meu nome e e-mail e entrem em contato comigo sobre este evento, conforme a política de privacidade.", submit: "Confirmar que vou",
      checkFailed: "Não conseguimos verificar se você pode se inscrever. Tente de novo.",
      restrictedTitle: "Esta celebração só aceita respostas pelo link pessoal", restrictedBody: "Peça o seu a quem convidou você. Se já tem, abra pela mensagem original.",
      doneTitle: "Pronto, você está dentro.", doneBody: "Guarde seu link pessoal: é a única forma de mudar sua resposta depois. Não o salvamos no seu navegador.",
      replayBody: "Já tínhamos sua resposta. Se perdeu seu link, peça um novo a quem convidou você.", linkLabel: "Seu link pessoal", copyLink: "Copiar link", copied: "Link copiado.",
      emailNotice: "Talvez não chegue um e-mail de confirmação. Seu link é o seu comprovante: guarde-o."
    }
  }
};
