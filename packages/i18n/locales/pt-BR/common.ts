import type { DeepStrings } from "../types.js";
import type { esBO } from "../es-BO/common.js";

/** Shared app strings (pt-BR). Same keys as es-BO, checked by type. */
export const ptBR: DeepStrings<typeof esBO> = {
  common: { loading: "Carregando…", retry: "Tentar de novo", cancel: "Cancelar", save: "Salvar", signOut: "Sair", more: "Mais", actions: "Ações", close: "Fechar", empty: "Nenhum resultado." },
  auth: {
    signOut: { title: "Tem certeza de que quer sair?", body: "Você pode cancelar para continuar na sua conta." },
    restoreUnavailable: { title: "Não conseguimos recuperar sua sessão", body: "Verifique sua conexão e tente de novo. Não é preciso sair.", retry: "Tentar de novo" },
    email: "E-mail", password: "Senha", signIn: "Entrar", register: "Criar minha conta", forgotPassword: "Esqueci minha senha",
    passwordsMatch: "As senhas coincidem.",
    recovery: {
      codeTitle: "Confira seu e-mail", codeIntro: "Se existir uma conta com {{email}}, enviamos um código de 6 dígitos. Ele vence em 10 minutos.",
      codeLabel: "Código de 6 dígitos", verify: "Verificar código", verifying: "Verificando…", invalid: "O código está errado ou vencido. Confira ou peça um novo.",
      resend: "Pedir outro código", resendIn: "Pedir outro código em {{seconds}} s", resent: "Se existir uma conta com esse e-mail, enviamos um novo código. Use o mais recente que chegar.",
      locked: "Você tentou o código muitas vezes. Peça um novo para continuar.", spam: "Não chegou? Confira a pasta de spam ou promoções.", change: "Trocar o e-mail",
      newTitle: "Escolha uma nova senha", newIntro: "Ao salvar, você entra aqui e encerramos sua sessão nos outros dispositivos.",
      newPassword: "Nova senha", confirm: "Repita a nova senha", submit: "Salvar e entrar", busy: "Salvando…",
      expired: "Passou muito tempo desde que você verificou o código. Comece de novo e enviaremos outro.", expiredTitle: "O código já não funciona", startOver: "Começar de novo"
    },
    consent: { sentence: "Aceito os [terms] e a [privacy].", openTerms: "Abrir os Termos de uso", openPrivacy: "Abrir a Política de privacidade" },
   
    signInTitle: "Entre no DOne", signInIntro: "Retome seu convite ou seus serviços de onde parou.",
    registerTitle: "Crie sua conta", registerIntro: "Conte quem você é e o que vai fazer. Leva dois minutos.",
    recoverTitle: "Recupere sua senha", recoverIntro: "Digite seu e-mail e enviaremos as instruções.",
    recoverSend: "Enviar instruções", recoverSent: "Pronto. Se houver uma conta com esse e-mail, enviamos um link que expira em 30 minutos. Confira também a pasta de spam.",
    signingIn: "Entrando…", creating: "Criando sua conta…",
    backToSignIn: "Voltar para entrar", noAccount: "Ainda não tem conta?", haveAccount: "Já tem conta?",
    role: "O que você vai fazer no DOne?", roleHost: "Estou organizando uma celebração", roleHostHint: "Crio meu convite e vejo quem vem.", roleProvider: "Ofereço serviços", roleProviderHint: "Recebo pedidos de quem organiza.", rolePlanner: "Ajudo a organizar", rolePlannerHint: "Ofereço organização de eventos como serviço profissional: apareço no marketplace e cuido dos eventos dos meus clientes.", rolePlannerNotice: "Sua ficha em “Organizadores de eventos” passa pela revisão da equipe do DOne antes de aparecer no marketplace e receber pedidos de orçamento.", organizerProviderReview: "Por enquanto a equipe do DOne habilita as fichas de organização de eventos. Escreva para nós e avisamos quando a sua estiver pronta:",
    sectionRole: "O que você vai fazer", sectionAbout: "Seus dados", sectionAccess: "Seu acesso", givenName: "Nome", familyName: "Sobrenome", phone: "Celular", phoneHint: "Usamos para avisos importantes.", city: "Cidade", cityOther: "Outra cidade", cityOtherLabel: "Em que cidade você está?", organizationPlanner: "Nome da sua empresa ou equipe", organizationPlannerHint: "É assim que você aparece para quem te adicionar às celebrações.", passwordConfirmation: "Repita a senha", marketingOptIn: "Quero receber novidades e dicas por e-mail (opcional).",
    passwordHint: "Mínimo de 12 caracteres. Uma frase fácil de lembrar serve.", showPassword: "Mostrar", hidePassword: "Ocultar", brandPitch: "Convide hoje. Amanhã você sabe quem vem.", brandBody: "Seus convidados respondem com um toque, sem criar conta. Você vê a lista sempre atualizada.",
    sessionEnded: "Sua sessão terminou. Entre de novo para continuar.",
    reset: { title: "Escolha uma nova senha", intro: "Ao salvar, todas as suas sessões abertas são encerradas, inclusive em outros dispositivos.", newPassword: "Nova senha", submit: "Salvar senha", busy: "Salvando…", doneTitle: "Sua senha foi alterada", doneBody: "Encerramos suas sessões abertas. Entre com a nova senha.", goSignIn: "Ir para entrar", linkInvalidTitle: "Este link não funciona mais", linkInvalidBody: "Talvez você já tenha usado, tenha passado mais de meia hora ou você pediu um mais recente. Peça outro e use o último que chegar.", requestNew: "Pedir um novo link" },
    verify: { title: "Confirmando seu e-mail", checking: "Um momento, estamos confirmando seu e-mail…", doneTitle: "E-mail confirmado", doneBody: "Obrigado. Agora sabemos que este e-mail é seu.", continue: "Continuar", failedBody: "Não conseguimos confirmar agora. Verifique sua conexão e tente de novo.", linkInvalidTitle: "Este link não funciona mais", linkInvalidBody: "Talvez você já tenha usado ou ele expirou (vale por 24 horas). Entre na sua conta e oferecemos um novo.", linkInvalidSignedIn: "Talvez você já tenha usado ou ele expirou (vale por 24 horas). Se seu e-mail ainda não estiver confirmado, enviamos um novo.", resend: "Enviar um novo link", resent: "Pronto. Se seu e-mail ainda não estava confirmado, um novo link chegará em alguns minutos." },
    signup: {
      progress: "Seu cadastro", step: "Etapa {{step}} de 4", back: "Voltar", next: "Avançar",
      stepLabels: { email: "Seu e-mail", account: "Sua conta", contact: "Como falar com você", access: "Seu acesso" },
      email: { title: "Vamos começar pelo seu e-mail", intro: "Enviamos um código de 6 dígitos para confirmar que o e-mail é seu.", send: "Enviar código", sending: "Enviando…" },
      code: { title: "Confira seu e-mail", intro: "Se o e-mail for válido, enviamos um código de 6 dígitos. Digite aqui.", forEmail: "E-mail: {{email}}", label: "Código de 6 dígitos", verify: "Verificar código", verifying: "Verificando…", invalid: "Código incorreto ou expirado. Peça outro.", resend: "Pedir outro código", resendIn: "Pedir outro código em {{seconds}} s", resent: "Pronto. Se o e-mail for válido, enviamos outro código.", change: "Trocar o e-mail", proofExpired: "A verificação do e-mail expirou. Peça um novo código para continuar." },
      haveAccount: "Já tenho conta, entrar",
      account: { title: "Conte quem você é", intro: "Escolha como vai usar o DOne e diga seu nome." },
      contact: { title: "Como falamos com você?", intro: "Só pedimos seu celular e sua cidade." },
      access: { title: "Crie sua senha", intro: "É a última etapa. Com ela você entra da próxima vez." },
      verified: "E-mail verificado"
    },
    resend: { soon: "Você poderá pedir outro código em {{seconds}} segundos.", ready: "Você já pode pedir outro código." },
    device: {
      title: "Confirme que é você", intro: "Você entrou de um dispositivo novo. Enviamos um código de 6 dígitos para {{email}}.",
      label: "Código de 6 dígitos", verify: "Confirmar e entrar", verifying: "Confirmando…", invalid: "O código está incorreto ou expirou. Confira ou peça um novo.",
      remember: "Lembrar este dispositivo", rememberHint: "Não pediremos o código de novo aqui. Não marque em um computador compartilhado.",
      resend: "Pedir outro código", resendIn: "Pedir outro código em {{seconds}} s", resent: "Enviamos um código novo. O anterior não funciona mais.",
      change: "Usar outra conta", locked: "Você tentou o código vezes demais. Peça um novo para continuar.",
      notYou: "Se não foi você, troque sua senha"
    },
    emailCode: {
      title: "Verifique seu e-mail", intro: "Para publicar e enviar seu convite, precisamos confirmar que o e-mail da sua conta é seu. Enquanto isso, você pode continuar montando o convite.",
      send: "Enviar código", sending: "Enviando…", sentTo: "Enviamos um código de 6 dígitos. Digite aqui.", label: "Código de 6 dígitos", verify: "Verificar e continuar", verifying: "Verificando…",
      invalid: "O código está incorreto ou expirou. Confira ou peça um novo.", verifyFailed: "Não conseguimos verificar o código. Verifique sua conexão e tente de novo.", sessionFailed: "Seu e-mail foi verificado, mas não conseguimos renovar sua sessão. Saia e entre de novo para publicar.", resend: "Pedir outro código", resendIn: "Pedir outro código em {{seconds}} s", resent: "Enviamos um código novo.",
      later: "Agora não", done: "E-mail verificado", failed: "Não conseguimos enviar o código. Tente de novo em instantes."
    },
    validation: { invalidCode: "Digite os 6 dígitos do código.", invalidPhone: "Confira o celular: faltam ou sobram dígitos.", passwordLong: "Use no máximo 128 caracteres.", passwordRule: "Essa senha não cumpre a regra: entre 12 e 128 caracteres. Tente outra frase.", passwordMismatch: "As senhas não coincidem.", required: "Falta este dado.", invalidEmail: "Confira o e-mail: ele deve ser como nome@email.com.", passwordShort: "Use pelo menos 12 caracteres. Uma frase curta funciona bem.", passwordBytes: "Essa senha é longa demais. Tente uma mais curta.", tooLong: "Está longo demais.", linkInvalid: "Este link não funciona mais." },
    failure: { invalidCredentials: "Esse e-mail e essa senha não coincidem. Confira ou recupere sua senha.", emailTaken: "Não conseguimos criar a conta com esses dados. Tente outro e-mail, ou entre se já tiver conta.", validation: "Alguns dados não são válidos. Confira os campos marcados.", offline: "Sem conexão no momento. Verifique sua internet e tente de novo.", unavailable: "As contas não estão respondendo agora. Tente de novo em alguns minutos.", unknown: "Algo não saiu como esperado. Tente de novo.", forbidden: "Esta conta não pode fazer isso. Se achar que é um erro, fale com a gente.", rateLimited: "Foram muitas tentativas. Você poderá tentar de novo em {{seconds}} s.", rateLimitedNoWait: "Foram muitas tentativas. Aguarde um momento e tente de novo." },
    guard: { checking: "Abrindo seu espaço…", forbiddenTitle: "Esta seção é de outra conta", forbiddenBody: "Não é possível abrir com esta conta. Entre com a conta certa ou volte ao seu espaço.", goHome: "Ir para meu espaço", noRole: "Sua conta ainda não tem uma função atribuída. Quem administra o DOne pode atribuir uma.", partnerRequest: "Tem um negócio de eventos? Peça para ser parceiro" }
  },
  connection: {
    offline: "Sem conexão", server: "O DOne não responde", slow: "Atualizando", withTime: "{{state}} · dados das {{time}}", withDate: "{{state}} · dados de {{time}}", back: "Conexão recuperada. Seus dados estão em dia.",
    needed: {
      offline: { title: "Você precisa de conexão para isto", changes: "Sem internet você pode ver suas celebrações, convidados e presentes. As mudanças podem ser feitas quando a conexão voltar.", guest: "A ficha de cada convidado precisa de conexão para abrir. Sem internet você pode ver a lista com as respostas." },
      server: { title: "O DOne não responde no momento", changes: "Enquanto isso, você pode ver suas celebrações, convidados e presentes. As mudanças podem ser feitas quando o DOne voltar a responder.", guest: "A ficha de cada convidado abre quando o DOne voltar a responder. Enquanto isso, você pode ver a lista com as respostas." }
    }
  },
  errorBoundary: { title: "Esta parte não pôde ser exibida", body: "Algo falhou ao abrir esta tela. Seus dados estão seguros. Tente de novo ou volte ao início.", retry: "Tentar de novo", home: "Ir para o início" },
  notFound: { title: "Esta página não existe", intro: "O link pode estar incompleto. Volte ao início e seguimos de lá.", home: "Ir para o início" },
  language: { label: "Idioma", "es-BO": "Español", "en-US": "English", "pt-BR": "Português" },
  invitation: {
    title: "Abra seu convite", body: "Este link foi feito para o app do DOne. Se você tiver o app instalado, abra por aqui; se não, pode continuar no navegador.", openApp: "Abrir no app do DOne",
    pendingTitle: "Este link usa um formato antigo", pendingBody: "Falta o nome da celebração no link. Peça a quem te convidou o link atualizado ou abra pelo app do DOne, que consegue resolver.", appTitle: "Abrindo seu convite", appBody: "Este link é de um formato antigo e não diz a qual celebração pertence. Peça a quem te convidou o link atualizado.", invalidTitle: "Este link não abre", invalidBody: "Pode estar faltando um pedaço ou ele já expirou. Peça um novo a quem te convidou.", home: "Ir para o início"
  },
  stubs: { host: { title: "Painel do anfitrião", description: "Gerencie sua celebração em um só lugar." }, provider: { title: "Portal do fornecedor", description: "Veja e responda seus pedidos." }, guest: { title: "Seu convite", description: "Confirme sua presença e veja os detalhes." } },
  ui: {
    formatLocale: "pt-BR",
    partnerDisclaimer: "Link patrocinado: ao abrir, você sai do DOne. O DOne conecta, mas não presta nem garante o serviço do fornecedor.", action: "Ação", loading: "Carregando…", empty: "Nenhuma informação disponível.", genericError: "Não foi possível concluir a ação.", close: "Fechar", emptyTable: "Nenhum registro.", chooseFile: "Escolher arquivo", dismiss: "Dispensar aviso", moreOptions: "Mais opções", searchPlaceholder: "Buscar", searchNoResults: "Nenhum resultado",
    datePlaceholder: "Escolher data", datePreviousMonth: "Mês anterior", dateNextMonth: "Próximo mês", dateToday: "Hoje", dateClear: "Limpar data", timePlaceholder: "Escolher horário", timeAm: "AM", timePm: "PM", timeHour: "Hora", timeMinute: "Minutos", timePeriod: "AM ou PM", timeDone: "OK", timeClear: "Limpar", confirmChange: "Confirmar alteração", cancel: "Cancelar",
    catalogTitle: "Catálogo de componentes", catalogIntro: "Cada bloco é um estado. Mesmos tokens no claro e no escuro.", catalogActions: "Ações", catalogState: "Estado:", catalogSave: "Salvar", catalogBlocked: "Bloqueado",
    catalogOpenDialog: "Abrir diálogo", catalogOpenPanel: "Abrir painel", catalogName: "Nome", catalogNamePlaceholder: "Digite seu nome", catalogNameError: "Digite seu nome completo.", catalogOption: "Opção", catalogOptionOne: "Opção um", catalogOptionTwo: "Opção dois", catalogOptionError: "Escolha uma opção.",
    catalogTerms: "Aceito os termos", catalogTermsError: "Você precisa aceitar.", catalogDate: "Data", catalogAttachment: "Anexo", catalogCard: "Conteúdo do cartão", catalogRowName: "Convite", catalogRowStatus: "Ativo", catalogColName: "Nome", catalogColStatus: "Status",
    catalogPanel: "Painel", catalogPanelBody: "Conteúdo do painel.", catalogDialog: "Confirmação", catalogDialogBody: "Revise esta ação antes de continuar.", catalogDone: "Ação concluída"
  },
  errors: { unauthorized: "Sua sessão expirou.", signInAgain: "Entrar de novo", forbidden: "Você não tem permissão para fazer isso.", conflict: "Este conteúdo mudou. Atualize e tente de novo.", validation: "Confira os dados informados.", tooMany: "Muitas solicitações. Aguarde um momento e tente de novo.", tooManyWait: "Muitas solicitações. Aguarde {{seconds}} s e tente de novo." },
  org: {
    nav: "Organizações", title: "Organizações", intro: "Reúna sua equipe para compartilhar celebrações.",
    createTitle: "Nova organização", nameLabel: "Nome da organização", nameHelp: "Até 120 caracteres.", create: "Criar organização", creating: "Criando…", created: "Organização criada.",
    plannerOnly: "Só contas de organizador de eventos podem criar organizações.",
    listTitle: "Suas organizações", empty: "Você ainda não faz parte de nenhuma organização.", open: "Ver {{name}}", owner: "Proprietário", retry: "Tentar de novo",
    membersTitle: "Membros de {{name}}", noMembers: "Ainda não há membros.", memberHost: "Anfitrião", memberPlanner: "Organizador de eventos", memberYou: "Você", memberNoEmail: "Pessoa sem e-mail visível",
    addTitle: "Convidar uma pessoa", emailLabel: "E-mail da pessoa", emailHelp: "A pessoa recebe um convite por e-mail e só entra na equipe se aceitar; se ainda não tiver conta, pode criar pelo e-mail.", roleLabel: "Função na organização", add: "Enviar convite", adding: "Enviando…", added: "Convite enviado para {{email}}. A pessoa entra na equipe quando aceitar.",
    ownerOnly: "Só o proprietário pode convidar outras pessoas.",
    pendingTitle: "Convites pendentes", pendingEmpty: "Nenhum convite pendente.", pendingRole: "{{role}} · expira em {{date}}", revoke: "Retirar", revoking: "Retirando…", revokeLabel: "Retirar o convite de {{email}}", revoked: "Convite retirado. O link não funciona mais.",
    myInvitations: "Ver os convites que recebi",
    validation: { nameRequired: "Digite um nome para a organização.", nameTooLong: "O nome pode ter até 120 caracteres.", emailRequired: "Digite o e-mail da pessoa.", emailInvalid: "Digite um e-mail válido, por exemplo nome@email.com." },
    errors: { notFound: "Não encontramos esta organização. Atualize a lista e tente de novo.", conflict: "Não foi possível convidar: essa pessoa já é membro, ou a organização tem convites pendentes demais. Retire algum e tente de novo.", forbidden: "Você não tem permissão para esta ação nesta organização.", revokeGone: "Esse convite já não estava pendente. Atualizamos a lista." },
    inbox: {
      title: "Convites", intro: "Aqui você vê as organizações que te convidaram. Você só entra se aceitar.", empty: "Você não tem convites pendentes.",
      unverified: "Verifique seu e-mail para ver seus convites aqui. Enquanto isso, você pode responder pelo link que chegou por e-mail.",
      card: "{{organization}} te convida como {{role}}.", expires: "Expira em {{date}}.",
      fromLinkTitle: "Você foi convidado para uma organização", fromLinkBody: "Aceite para entrar na equipe, ou recuse o convite.",
      accept: "Aceitar", accepting: "Aceitando…", decline: "Recusar", declining: "Recusando…",
      acceptLabel: "Aceitar o convite de {{organization}}", declineLabel: "Recusar o convite de {{organization}}", thisOrganization: "esta organização",
      confirmDeclineTitle: "Recusar o convite?", confirmDeclineBody: "Você não poderá aceitar depois. Se mudar de ideia, peça um novo convite.",
      accepted: "Pronto, agora você faz parte da equipe.", declined: "Você recusou o convite.", goToTeams: "Ver minhas organizações",
      errors: { notFound: "Este convite não está mais disponível: expirou, já foi respondido ou é para outra conta. Entre com a conta do e-mail convidado.", forbidden: "Para responder, abra o link do e-mail do convite ou verifique seu e-mail.", conflict: "Você já faz parte desta organização." }
    }
  },
  phoneField: { country: "Código do país" },
  places: {
    country: "País", city: "Cidade", cityNone: "Sem cidade", cityOther: "Outra cidade", cityOtherLabel: "Escreva sua cidade", cityOtherPlaceholder: "Por exemplo, Vallegrande",
    countries: { BO: "Bolívia", AR: "Argentina", BR: "Brasil", CL: "Chile", CO: "Colômbia", EC: "Equador", PY: "Paraguai", PE: "Peru", UY: "Uruguai", VE: "Venezuela", MX: "México", US: "Estados Unidos", ES: "Espanha" }
  },
  theme: {
    title: "Aparência", label: "Tema do app", darkMode: "Modo escuro", system: "Sistema", light: "Claro", dark: "Escuro",
    help: "\"Sistema\" segue o modo do seu dispositivo. O convite que seus convidados veem não muda."
  }
};
