import { DomainError } from './errors';

/** AIProfile — tudo o que define como a IA se porta e responde (por tenant). */
export type Tone = 'amigavel' | 'formal' | 'direto';
export type Length = 'curtas' | 'medias' | 'detalhadas';
export type Address = 'voce' | 'senhor';

export interface FewShot { q: string; a: string }
export interface ReferenceFile { id: string; name: string; kind: 'catalogo' | 'politicas' | 'outro'; text: string }

export interface AIProfile {
  assistantName: string;
  persona: string;
  storeDescription: string;
  /** texto livre de contexto (o que aparece no campo "Contexto do negócio") */
  businessContext: string;
  tone: Tone;
  useEmojis: boolean;
  length: Length;
  address: Address;
  business: {
    sells: string; deadlines: string; shipping: string; payment: string;
    exchanges: string; hours: string; address: string;
  };
  alwaysDo: string[];
  neverDo: string[];
  limits: {
    maxDiscountPct: number;
    canNegotiateShipping: boolean;
    canReserve: boolean;
    reserveHours: number;
    canSendPix: boolean;
    canOfferCoupon: boolean;
    autoReply: boolean;
  };
  forbiddenTopics: string[];
  handoff: {
    onExplicitRequest: boolean; onComplaint: boolean;
    aboveValueCents: number | null; onAngry: boolean; keywords: string[];
  };
  examples: FewShot[];
  messages: { greeting: string; outOfHours: string; followup1: string; followup2: string; followup3: string };
  references: ReferenceFile[];
  imageToText: { enabled: boolean; provider: 'google_vision' | 'gemini_vision' | 'mock' };
  /** ouvir os áudios do cliente: a mensagem de voz vira texto (Gemini) e a IA responde ao que foi falado */
  audioToText?: { enabled: boolean };
}

/**
 * IA padrão de toda loja nova: vendedora de loja de celular, que atende qualquer mensagem (até um "oi"),
 * entende o que o cliente procura e conduz até a compra. Os follow-ups de recuperação usam as mensagens abaixo.
 */
export function defaultAIProfile(storeName = 'sua loja'): AIProfile {
  return {
    assistantName: 'Rê',
    persona: `Rê, vendedora da ${storeName}, loja de celulares. Educada, calorosa e persuasiva na medida certa: entende o que o cliente precisa, recomenda o aparelho certo e conduz até a compra sem pressionar.`,
    storeDescription: 'Loja de celulares',
    businessContext: 'Atendimento de vendas de celulares pelo WhatsApp. Preço e estoque só valem os do sistema; o que não estiver no sistema, a equipe confirma.',
    tone: 'amigavel', useEmojis: false, length: 'curtas', address: 'voce',
    business: { sells: 'Celulares e acessórios', deadlines: '', shipping: '', payment: '', exchanges: '', hours: 'Seg a sex, 8h às 20h; sáb, 9h às 14h', address: '' },
    alwaysDo: [
      'Cumprimentar com simpatia e agradecer o contato; responder toda mensagem, mesmo um simples "oi"',
      'Descobrir modelo, memória (GB), cor e se o cliente quer novo ou seminovo, uma pergunta por vez',
      'Apresentar até 3 opções do estoque, com o preço do sistema e um benefício de cada',
      'Informar preço e estoque só do sistema (consultar antes de responder)',
      'Oferecer a foto do aparelho e separar por 24 h quando o cliente hesitar',
      'Chamar o cliente pelo nome quando souber',
      'Terminar sempre com uma pergunta que leve ao próximo passo da compra',
    ],
    neverDo: ['Inventar preços, modelos, estoque ou condições de pagamento', 'Prometer prazo, frete ou parcelamento que não estejam no contexto', 'Insistir quando o cliente disser que não quer'],
    limits: { maxDiscountPct: 5, canNegotiateShipping: false, canReserve: true, reserveHours: 24, canSendPix: true, canOfferCoupon: true, autoReply: true },
    forbiddenTopics: ['Política', 'Religião'],
    handoff: { onExplicitRequest: true, onComplaint: true, aboveValueCents: 500000, onAngry: true, keywords: ['falar com humano', 'atendente', 'gerente', 'falar com alguém'] },
    examples: [
      { q: 'oi', a: `Oi! Que bom que você chamou. Aqui é a Rê, da ${storeName}.\n\nEstá procurando algum iPhone ou outro celular? Me conta que eu te ajudo a escolher.` },
      { q: 'quais iphones vocês têm?', a: 'Temos várias opções lindas! Pra eu te indicar o ideal: você prefere um mais em conta ou um modelo Pro, com câmera mais completa?' },
      { q: 'tá caro', a: 'Entendo! Ele vale cada centavo pela câmera e pela bateria que aguenta o dia todo.\n\nSe preferir, tenho uma opção mais em conta no estoque. Quer que eu te mostre?' },
      { q: 'manda foto', a: 'Claro! Já te mando a foto dele, olha só.' },
      { q: 'vou pensar', a: 'Claro, sem pressa! Quer que eu separe o aparelho por 24 h pra você não perder?' },
    ],
    messages: {
      greeting: `Oi! Aqui é a Rê, da ${storeName}. Está procurando algum celular?`,
      outOfHours: 'Estamos fora do horário agora, mas já anotei sua mensagem e respondo assim que abrirmos.',
      followup1: 'Oi! Ainda pensando no celular que você viu? Posso te ajudar a fechar agora.',
      followup2: 'Consigo uma condição especial para você fechar hoje, até 5% de desconto. Quer que eu separe?',
      followup3: 'Vou pedir para alguém da equipe falar com você, tudo bem?',
    },
    references: [],
    imageToText: { enabled: true, provider: 'gemini_vision' },
    audioToText: { enabled: true },
  };
}

const TONES: Tone[] = ['amigavel', 'formal', 'direto'];
const LENGTHS: Length[] = ['curtas', 'medias', 'detalhadas'];

export function validateAIProfile(p: AIProfile): void {
  if (!p.assistantName?.trim() || p.assistantName.length > 40) throw new DomainError('VALIDATION', 'Nome do assistente obrigatório (até 40 caracteres)');
  if (!TONES.includes(p.tone)) throw new DomainError('VALIDATION', 'Tom inválido');
  if (!LENGTHS.includes(p.length)) throw new DomainError('VALIDATION', 'Tamanho de resposta inválido');
  if (p.address !== 'voce' && p.address !== 'senhor') throw new DomainError('VALIDATION', 'Tratamento inválido');
  const d = p.limits.maxDiscountPct;
  if (!Number.isFinite(d) || d < 0 || d > 50) throw new DomainError('VALIDATION', 'Desconto máximo deve estar entre 0 e 50%');
  if (p.limits.reserveHours < 0 || p.limits.reserveHours > 168) throw new DomainError('VALIDATION', 'Tempo de reserva deve estar entre 0 e 168 h');
  if (p.examples.length > 20) throw new DomainError('VALIDATION', 'No máximo 20 exemplos');
  const totalRef = p.references.reduce((s, r) => s + r.text.length, 0);
  if (totalRef > 200_000) throw new DomainError('VALIDATION', 'Arquivos de referência muito grandes (máx. 200 mil caracteres)');
}

/** Mescla parcial vinda da API sobre o perfil atual (deep merge raso de 1 nível). */
export function mergeAIProfile(base: AIProfile, patch: Partial<AIProfile>): AIProfile {
  const out: any = { ...base };
  for (const [k, v] of Object.entries(patch ?? {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && typeof (base as any)[k] === 'object' && !Array.isArray((base as any)[k])) out[k] = { ...(base as any)[k], ...v };
    else if (v !== undefined) out[k] = v;
  }
  return out as AIProfile;
}

/** Prévia da primeira resposta (onboarding): mostra o tom escolhido antes de qualquer cliente escrever. */
export function firstReplyPreview(p: Pick<AIProfile, 'assistantName' | 'tone'>, storeName: string, productModel: string | null): string {
  const name = (p.assistantName || 'Rê').trim();
  const art = /a$|ê$/i.test(name) ? 'a' : 'o';
  const prod = productModel ?? 'nosso catálogo';
  if (p.tone === 'formal') return `Olá, tudo bem? Sou ${art} ${name}, assistente da ${storeName}. Posso ajudar com o ${prod}? Qual numeração deseja?`;
  if (p.tone === 'direto') return `Oi! ${prod} disponível do 36 ao 43. Qual número você usa?`;
  return `Oi! Aqui é ${art} ${name}, da ${storeName}. Vi que você se interessou pelo ${prod}. Quer que eu veja seu número?`;
}
