import type { DeepStrings } from "../types.js";
import type { celebrationEsBO } from "../es-BO/celebration.js";

/** Public celebration site (F08, F10) and theme engine (F09). Same keys as es-BO, checked by type. */
export const celebrationPtBR: DeepStrings<typeof celebrationEsBO> = {
  sections: { story: "Nossa história", schedule: "Programação", venues: "Locais", gallery: "Galeria", dressCode: "Traje", faq: "Perguntas frequentes", recommendations: "Recomendações", gifts: "Presentes", rsvp: "Confirme sua presença" },
  hero: { countdown_one: "Falta {{count}} dia", countdown_other: "Faltam {{count}} dias", today: "É hoje", inProgress: "Acontecendo agora", finished: "Encerrado" },
  dock: { label: "Ações do convite" },
  actions: { title: "Confirme e escolha seu presente", label: "Confirmar presença e presentes" },
  nav: { label: "Seções da celebração", home: "Início", providers: "Fornecedores para meu evento" },
  schedule: { zoneNote: "Os horários estão no horário local do evento ({{zone}}).", at: "Em {{place}}" },
  venues: { howToGetThere: "Como chegar", showMap: "Ver mapa", hideMap: "Ocultar mapa", copyAddress: "Copiar endereço", copied: "Endereço copiado.", copyFailed: "Não conseguimos copiar o endereço. Você pode selecionar e copiar.", mapOfPlace: "Mapa do local", mapLabel: "Mapa de {{name}}", mapPrivacy: "Ao abrir o mapa, seu navegador se conecta ao OpenStreetMap, que pode receber dados da sua visita.", mapLoading: "Carregando o mapa…", mapUnavailable: "Não conseguimos carregar o mapa.", openInOsm: "Abrir no OpenStreetMap", searchNote: "Abre a busca deste endereço no OpenStreetMap; não é um ponto confirmado.", unverified: "O ponto no mapa não foi verificado; confirme com os anfitriões.", kind: { ceremony: "Cerimônia", reception: "Recepção", other: "Local" } },
  recommendations: { view: "Ver opção", kind: { lodging: "Hospedagem", transport: "Transporte", other: "Recomendação" } },
  gallery: { photo: "Foto {{n}} de {{total}}", open: "Abrir {{label}} em tamanho real", enlarge: "Ampliar foto", close: "Fechar", previous: "Anterior", next: "Próxima" },
  rsvp: { body: "Confirme sua presença pelo link pessoal que você recebeu no convite.", cta: "Confirmar presença", findLink: "Encontre seu link pessoal" },
  gifts: { intro: "Reserve um presente com um toque e ninguém mais vai dar o mesmo.", cta: "Ver presentes", ctaEmpty: "Presentes: em breve", ctaClosed: "Presentes: lista encerrada" },
  media: { playShort: "Reproduzir", pauseShort: "Pausar", openVideo: "Ver o vídeo", openMusic: "Ouvir", openMap: "Ver o mapa", retryShort: "Tentar de novo", loading: "Carregando {{provider}}…", loadFailed: "Não conseguimos carregar {{provider}}. Verifique sua conexão e tente de novo.", retry: "Tentar de novo: {{title}}", playVideo: "Ver o vídeo: {{title}}", playMusic: "Ouvir: {{title}}", showMap: "Ver o mapa: {{title}}", privacy: "Ao tocar, carregamos conteúdo de {{provider}}, e esse site pode receber dados da sua visita.", play: "Reproduzir {{title}}", pause: "Pausar {{title}}", progress: "Progresso de {{title}}", audioError: "Não conseguimos tocar a música. Tente de novo." },
  app: { invitationFrame: "Convite", previewFrame: "Prévia do convite", loading: "Carregando o convite…", previewLoading: "Carregando a prévia…", previewError: "Não conseguimos carregar a prévia. Verifique sua conexão e tente de novo.", previewRetry: "Tentar a prévia de novo", misconfiguredTitle: "Este convite não pode ser aberto por aqui", misconfiguredBody: "Quem compartilhou com você pode enviar outro link. A lista de presentes continua a um toque." },
  notFound: { title: "Esta celebração não está disponível", body: "O link pode estar digitado errado ou os anfitriões ainda não publicaram.", home: "Ir para o início" },
  meta: { description: "{{eventType}} · {{date}} · {{venue}}", fallbackDescription: "Todas as informações da celebração em um só lugar.", sectionTitle: "{{section}} · {{title}}" },
  language: { label: "Idioma", "es-BO": "Español", "en-US": "English", "pt-BR": "Português", translating: "Alguns textos ainda estão sendo traduzidos.", original: "Alguns textos aparecem no idioma original." },
  site: { title: "DOne · Celebrações com o seu jeito", description: "Sites para casamentos, festas de 15 anos, batizados e mais, com confirmação de presença e lista de presentes.", tagline: "Celebrações memoráveis, organizadas em um só lugar.", directory: "Encontre fornecedores para seu evento" },
  errors: { unavailable: "Não conseguimos carregar esta página. Tente de novo em alguns minutos." }
};
