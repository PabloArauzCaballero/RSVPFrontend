import type { DeepStrings } from "../types.js";
import type { hostMessagesEsBO } from "../es-BO/host-messages.js";

/** W6: o anfitrião convida e lembra pelo WhatsApp, «Minhas mensagens», compartilhar pelo WhatsApp ao publicar e o botão do convidado para o anfitrião. Tipado chave por chave contra `es-BO/host-messages.ts`. */
export const hostMessagesPtBR: DeepStrings<typeof hostMessagesEsBO> = {
  cases: {
    HOST_INVITATION: "Convite",
    HOST_REMINDER: "Lembrete",
    HOST_THANKS: "Agradecimento"
  },
  detail: {
    title: "Escrever pelo WhatsApp",
    intro: "Escolha a mensagem, confira o texto e a conversa com {{name}} abre no seu WhatsApp com o link pessoal.",
    invite: "Convidar pelo WhatsApp",
    remind: "Lembrar pelo WhatsApp",
    noPhone: "{{name}} não tem número de WhatsApp na sua lista. Adicione para abrir a conversa com o link pessoal.",
    hidden: "Só quem administra a celebração pode escrever aos convidados pelo WhatsApp.",
    answered: "{{name}} já respondeu. Você ainda pode escrever do seu WhatsApp."
  },
  phone: {
    add: "Adicionar número",
    change: "Alterar número",
    addFor: "Adicionar número de WhatsApp de {{name}}",
    changeFor: "Alterar número de WhatsApp de {{name}}",
    addTitle: "Adicionar o número de {{name}}",
    changeTitle: "Alterar o número de {{name}}",
    label: "Número de WhatsApp de {{name}}",
    help: "Escolha o país e digite o número sem o código.",
    changeNote: "Se você já escreveu para o número anterior, essa conversa deixa de contar aqui. O link pessoal que a pessoa já tem continua funcionando.",
    save: "Salvar número",
    cancel: "Cancelar",
    added: "Salvamos o número de {{name}}. Agora você pode escrever pelo WhatsApp.",
    changed: "Alteramos o número de {{name}}. A próxima conversa abre com o número novo.",
    errors: {
      required: "Digite o número de WhatsApp de {{name}}.",
      phone: "Confira o número: faltam ou sobram dígitos.",
      server: "Não conseguimos salvar esse número. Escolha o país e digite o número completo, por exemplo +55 11 91234 5678.",
      contactRequired: "{{name}} precisa de um e-mail ou telefone. Digite outro número.",
      forbidden: "Só quem administra a celebração pode alterar o número de um convidado.",
      missing: "Não encontramos mais {{name}} na sua lista. Volte para a lista de convidados."
    }
  },
  status: {
    openedCase: "{{case}}: aberto no WhatsApp em {{date}}"
  },
  confirm: {
    checking: "Conferindo o texto com o DOne…",
    confirmed: "Este é o texto exato. O link pessoal aparece como ••• e é completado ao abrir o WhatsApp.",
    failed: "Não conseguimos conferir o texto. Verifique sua conexão e tente de novo.",
    retry: "Conferir de novo",
    problems: {
      connection: "Não conseguimos conferir o texto. Verifique sua conexão e tente de novo.",
      unavailable: "O DOne não conseguiu preparar o texto agora. Tente de novo em alguns minutos.",
      disabled: "Escrever pelo WhatsApp ainda não está ativado neste servidor do DOne. Avise a equipe do DOne.",
      notPublished: "Publique o convite antes de escrever pelo WhatsApp: o link pessoal só funciona com o convite publicado.",
      template: "Essa mensagem não está mais disponível. Escolha outra da lista.",
      text: "O DOne não aceitou o texto editado. Confira se ele usa só as variáveis desta mensagem e se não passa do tamanho máximo.",
      missing: "Não encontramos mais este convidado ou a celebração. Volte para a lista de convidados.",
      forbidden: "Só quem administra a celebração pode escrever aos convidados.",
      session: "Sua sessão terminou. Entre de novo para escrever pelo WhatsApp."
    }
  },
  errors: {
    notPublished: "Publique o convite antes de escrever pelo WhatsApp: o link pessoal só funciona com o convite publicado.",
    goPublish: "Ir para publicar",
    limit: "Você chegou ao limite de mensagens por enquanto. Tente mais tarde.",
    generic: "Não conseguimos preparar o link do WhatsApp. Tente de novo.",
    retry: "Tentar de novo",
    leftOut: "Não conseguimos preparar o link de {{name}}: {{reason}}."
  },
  reasons: {
    NO_PHONE: "não tem número de WhatsApp",
    OPTED_OUT: "pediu para não receber convites",
    LIMIT: "chegou ao limite de mensagens por enquanto",
    BOUNCED: "o número não recebe mensagens"
  },
  queue: {
    invite: "Convidar os pendentes pelo WhatsApp",
    remind: "Lembrar os pendentes",
    titleInvite: "Convidar os pendentes",
    titleRemind: "Lembrar os pendentes",
    intro: "Abre uma conversa por vez. Envie a mensagem no WhatsApp e volte ao DOne para seguir com o próximo.",
    progress: "{{done}} de {{total}}",
    openFor: "Abrir o WhatsApp para {{name}}",
    openedFor: "Aberto no WhatsApp para {{name}}. Quando voltar, siga com o próximo.",
    next: "Próximo: {{name}}",
    skip: "Pular",
    summary: "Ver o resumo",
    finish: "Terminar",
    done: "Pronto. Você abriu o WhatsApp para {{opened}} de {{total}} convidados.",
    none: "Não há convidados pendentes com número de WhatsApp.",
    leftOutTitle: "Ficaram de fora ({{count}})",
    leftOutItem: "{{name}}: {{reason}}",
    current: "Agora: {{name}}",
    rowAction: "Escrever para {{name}} pelo WhatsApp"
  },
  messages: {
    entry: "Minhas mensagens",
    title: "Minhas mensagens",
    intro: "As mensagens para escrever aos seus convidados pelo WhatsApp. Valem para todas as suas celebrações.",
    caseGroup: "Tipo de mensagem",
    own: "Suas mensagens",
    done: "Do DOne",
    defaultBadge: "Padrão",
    makeDefault: "Usar como padrão",
    madeDefault: "Agora «{{name}}» é a mensagem padrão.",
    create: "Nova mensagem",
    edit: "Editar",
    remove: "Excluir",
    removeTitle: "Excluir «{{name}}»?",
    removeBody: "Se era a mensagem padrão, volta a ser usada a do DOne.",
    removed: "Mensagem excluída.",
    name: "Nome da mensagem",
    nameHelp: "Só você vê. Até 60 caracteres.",
    textFor: "Texto em {{language}}",
    textHelp: "Escreva pelo menos um idioma. O convidado recebe o do idioma dele; se faltar, outro desta mensagem.",
    variables: "Variáveis que você pode usar",
    insert: "Inserir {{variable}}",
    nameNotice: "{nombre} é o nome do convidado como você cadastrou.",
    preview: "Pré-visualização",
    previewNote: "Com dados de exemplo. O DOne confere o texto real ao abrir o WhatsApp.",
    save: "Salvar",
    cancel: "Cancelar",
    saved: "Mensagem salva.",
    empty: "Você ainda não tem mensagens próprias para este caso.",
    loading: "Carregando suas mensagens…",
    stale: "Esta mensagem mudou em outro lugar. Carregamos de novo: confira e salve outra vez.",
    limit: "Você pode ter até 10 mensagens próprias por caso. Exclua uma para criar outra.",
    unknownVariable: "{{variable}} não pode ser usada nesta mensagem. Use {{allowed}}.",
    nameRequired: "Escreva um nome para a mensagem.",
    textRequired: "Escreva o texto em pelo menos um idioma.",
    tooLong: "No máximo {{max}} caracteres ({{count}} agora).",
    saveError: "Não conseguimos salvar a mensagem. Tente de novo.",
    languages: { "es-BO": "espanhol", "en-US": "inglês", "pt-BR": "português" },
    sample: {
      nombre: "Ana",
      anfitrion: "Luís",
      celebracion: "Nosso casamento",
      fecha: "19 de dezembro de 2026",
      hora: "19:00",
      lugar: "Salão Los Pinos",
      fechaLimite: "10 de dezembro"
    }
  },
  publish: {
    share: "Compartilhar pelo WhatsApp",
    shareHint: "Abre o WhatsApp para você escolher a conversa. Sai do DOne."
  },
  guestToHost: {
    action: "Escrever pelo WhatsApp",
    actionFor: "Escrever pelo WhatsApp para {{hosts}}",
    hint: "Sai do DOne e abre o WhatsApp com uma saudação que você pode mudar."
  }
};
