/**
 * Intenção da conversa, por regras (sem chamar a IA: não gasta cota e dá sempre o mesmo resultado).
 * - comprar_celular: fala de celular/modelo + sinal de compra (preço, "quero", "tem…?", parcelas, pix…)
 * - assistencia: celular com defeito, conserto, garantia (não é venda: não entra na recuperação)
 * Quem decide o que fazer com a intenção é o flow builder (condição "Intenção da conversa").
 */
export type ConversationIntent = 'comprar_celular' | 'assistencia';
export const INTENT_LABELS: Record<ConversationIntent, string> = { comprar_celular: 'Quer comprar celular', assistencia: 'Assistência / conserto' };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const BRANDS = /\b(iphones?|ipones?|aifones?|samsungs?|galaxys?|xiaomis?|redmis?|poco|motorolas?|moto ?g ?\d*|moto ?e ?\d+|moto edge|realme|oppo|asus|zenfone|nokia|pixel|infinix|tecno|huawei|honor|oneplus)\b/;
const PHONE = /\b(celular|celulares|cel|smartphone|smartfone|telefone novo|aparelhos?|modelos?)\b/;
const BUY = /\b(tem|quais|compra|comprar|compro|quero|queria|gostaria|procuro|procurando|preciso de um|tem (o|a|um|uma|esse|essa|algum)|tem\b.*\?|voces tem|vcs tem|vc tem|tera|preco|precos|valor|quanto (custa|sai|fica|ta|esta|e)|qto|quanto\??$|parcel|vezes|a vista|avista|pix|cartao|boleto|disponivel|estoque|lacrado|novo|seminovo|semi novo|usado|promocao|desconto|orcamento|interesse|interessad|reserva|separa|fechar|levar)\b/;
const REPAIR = /\b(conserto|consertar|arrumar|quebr\w*|tela trincada|trinc\w*|nao liga|nao carrega|bateria (viciada|ruim|estufada)|assistencia|garantia|defeito|troca de tela|trocar a tela|molhou|caiu na agua|travando)\b/;

const MODEL = /\b(iphone ?(se|x[rs]?|\d{1,2})(?: ?(pro max|pro|plus|mini))?|galaxy ?([saz] ?\d{1,3}|note ?\d{1,2})(?: ?(ultra|plus|fe))?|redmi ?(note ?)?\d{1,2}[a-z]?(?: ?pro)?|poco ?[xfm] ?\d|moto ?(g ?\d{0,3}|e ?\d{1,3}|edge ?\d{0,3})(?: ?(plus|power|play))?|xiaomi ?\d{1,2}[a-z]?)\b/;

export interface IntentResult { intent: ConversationIntent; label: string | null }

/** Modelo citado, com a grafia de vitrine ("iPhone 13 Pro Max", "Galaxy S23"). */
export function mentionedModel(text: string): string | null {
  const m = norm(text).match(MODEL);
  if (!m) return null;
  return m[0].replace(/\s+/g, ' ').trim()
    .replace(/^iphone/, 'iPhone').replace(/^galaxy/, 'Galaxy').replace(/^redmi/, 'Redmi').replace(/^poco/, 'Poco').replace(/^moto/, 'Moto').replace(/^xiaomi/, 'Xiaomi')
    .replace(/\b(pro max|pro|plus|mini|ultra|fe|note|edge|power|play)\b/g, (w) => w.split(' ').map((p) => (p === 'fe' ? 'FE' : p[0].toUpperCase() + p.slice(1))).join(' '))
    .replace(/\b([a-z]) ?(\d)/g, (_, l, d) => `${l.toUpperCase()}${d}`);
}

export function detectIntent(text: string): IntentResult | null {
  const t = norm(text ?? '').trim();
  if (!t) return null;
  const phone = BRANDS.test(t) || PHONE.test(t) || MODEL.test(t);
  if (!phone) return null;
  const buy = BUY.test(t);
  const repair = REPAIR.test(t);
  const model = mentionedModel(text);
  // "quero comprar outro, o meu quebrou" é venda; "meu iphone quebrou" é assistência
  if (buy && (!repair || /\b(compra|comprar|outro|novo|trocar por|upgrade)\b/.test(t))) return { intent: 'comprar_celular', label: model ?? 'Celular' };
  if (repair) return { intent: 'assistencia', label: model ? `${model} · assistência` : 'Assistência' };
  // só o modelo ("iPhone 13 128gb?") também é interesse de compra numa loja de celular
  if (model && /\d{2,3} ?gb|\?|cor|preto|branco|azul|roxo|verde|rosa|dourado|prata/.test(t)) return { intent: 'comprar_celular', label: model };
  return null;
}
