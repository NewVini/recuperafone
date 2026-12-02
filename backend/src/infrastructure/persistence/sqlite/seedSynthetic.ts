/**
 * Volume sintético do seed de demonstração/QA. Os números do design (1.284 clientes, 128 produtos / 412 variações,
 * 87 recuperados no mês…) vêm de dados reais no banco: as linhas visíveis nas telas são as do design e o restante
 * é gerado aqui de forma determinística (mesmo resultado a cada seed), sempre ordenado depois das linhas do design.
 */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export interface CatalogItem { model: string; variant: string; name: string; sku: string; priceCents: number; stock: number; stockMax: number; sold30d: number }

/** Modelos e variações reais da Loja Aurora (os do design) — 4 modelos, 8 variações. */
export const AURORA_CATALOG: (CatalogItem & { id: string })[] = [
  { id: 'p_rp38pt', model: 'Runner Pro', variant: 'preto 38', name: 'Runner Pro preto 38', sku: 'RP-38-PT', priceCents: 34990, stock: 2, stockMax: 20, sold30d: 9 },
  { id: 'p_rp42az', model: 'Runner Pro', variant: 'azul 42', name: 'Runner Pro azul 42', sku: 'RP-42-AZ', priceCents: 34990, stock: 0, stockMax: 20, sold30d: 6 },
  { id: 'p_tx40cz', model: 'Trail X', variant: 'cinza 40', name: 'Trail X cinza 40', sku: 'TX-40-CZ', priceCents: 42990, stock: 14, stockMax: 20, sold30d: 7 },
  { id: 'p_sc39pt', model: 'Slide Comfort', variant: 'preto 39', name: 'Slide Comfort preto 39', sku: 'SC-39-PT', priceCents: 11990, stock: 4, stockMax: 30, sold30d: 11 },
  { id: 'p_sc41pt', model: 'Slide Comfort', variant: 'preto 41', name: 'Slide Comfort preto 41', sku: 'SC-41-PT', priceCents: 11990, stock: 0, stockMax: 30, sold30d: 8 },
  { id: 'p_kmumx', model: 'Kit meias (3 pares)', variant: '', name: 'Kit meias (3 pares)', sku: 'KM-U-MX', priceCents: 12990, stock: 56, stockMax: 80, sold30d: 21 },
  { id: 'p_rp37br', model: 'Runner Pro', variant: 'branco 37', name: 'Runner Pro branco 37', sku: 'RP-37-BR', priceCents: 34990, stock: 5, stockMax: 20, sold30d: 4 },
  { id: 'p_rp38br', model: 'Runner Pro', variant: 'branco 38', name: 'Runner Pro branco 38', sku: 'RP-38-BR', priceCents: 34990, stock: 8, stockMax: 20, sold30d: 3 },
];

// nomes sem palavras que colidam com as buscas da IA (runner, pro, trail, slide, kit, cores, numeração)
const CATS: [string, string, number][] = [
  ['Camiseta Dry', 'CD', 8990], ['Regata Fit', 'RF', 6990], ['Bermuda Treino', 'BT', 9990], ['Legging Fitness', 'LF', 13990], ['Jaqueta Corta-Vento', 'JV', 24990],
  ['Garrafa Térmica', 'GT', 7990], ['Viseira Esportiva', 'VE', 4990], ['Munhequeira', 'MU', 2990], ['Bolsa Academia', 'BA', 15990], ['Mochila Esportiva', 'ME', 19990],
  ['Boné Aba Curva', 'BC', 7990], ['Top Fitness', 'TF', 8990], ['Calça Jogger', 'CJ', 15990], ['Moletom Basic', 'MB', 18990],
];
const LINES: [string, string][] = [['Aurora', 'AUR'], ['Brisa', 'BRI'], ['Cometa', 'COM'], ['Duna', 'DUN'], ['Eclipse', 'ECL'], ['Farol', 'FAR'], ['Galáxia', 'GAL'], ['Horizonte', 'HOR'], ['Íris', 'IRI']];
const SIZES = ['P', 'M', 'G', 'GG'];

/** 124 modelos / 404 variações sintéticas (com as 8 reais: 128 modelos / 412 variações). 3 em baixa, nenhuma esgotada. */
export function syntheticCatalog(): CatalogItem[] {
  const r = rng(412);
  const out: CatalogItem[] = [];
  let m = 0;
  for (const [cat, cc, base] of CATS) for (const [line, lc] of LINES) {
    if (m >= 124) break;
    const nVar = m < 32 ? 4 : 3;
    const model = `${cat} ${line}`;
    for (let v = 0; v < nVar; v++) {
      const size = SIZES[v];
      const low = out.length === 40 || out.length === 170 || out.length === 300;
      out.push({ model, variant: size, name: `${model} ${size}`, sku: `${cc}-${lc}-${size}`, priceCents: base + Math.floor(r() * 4) * 1000, stock: low ? 3 + (out.length % 3) : 6 + Math.floor(r() * 35), stockMax: 40, sold30d: Math.floor(r() * 6) });
    }
    m++;
  }
  return out;
}

/** Planilha do onboarding (rascunho): mesmas 412 variações, com colunas no formato de um ERP comum. */
export function catalogCsv(): string {
  const rows = [...AURORA_CATALOG, ...syntheticCatalog()].map((p) => [p.model, p.sku, (p.priceCents / 100).toFixed(2).replace('.', ','), String(p.stock), p.variant]);
  return ['nome_produto;cod;valor_venda;qtd;tam_cor', ...rows.map((r) => r.join(';'))].join('\n') + '\n';
}

const FIRST = ['Ana', 'Bruna', 'Caio', 'Daniela', 'Eduardo', 'Fábio', 'Gabriela', 'Heitor', 'Isabela', 'João', 'Karina', 'Lucas', 'Mariana', 'Nícolas', 'Olívia', 'Paulo', 'Quésia', 'Renata', 'Sérgio', 'Talita', 'Ulisses', 'Vanessa', 'Wagner', 'Yasmin', 'Zeca', 'Aline', 'Bernardo', 'Camila', 'Davi', 'Elaine', 'Felipe', 'Giovana', 'Hugo', 'Ingrid', 'Júlio', 'Larissa', 'Márcio', 'Natália', 'Otávio', 'Priscila'];
const LAST = ['Almeida', 'Barbosa', 'Cardoso', 'Dias', 'Esteves', 'Freitas', 'Gomes', 'Holanda', 'Lima', 'Macedo', 'Nogueira', 'Oliveira', 'Pereira', 'Queiroz', 'Ramos', 'Santos', 'Teixeira', 'Vasconcelos', 'Xavier', 'Pinheiro', 'Castro', 'Moura', 'Bezerra', 'Sampaio', 'Fontenele', 'Cavalcante', 'Brito', 'Maia', 'Rocha', 'Leitão', 'Saraiva', 'Melo'];
export function syntheticName(i: number) { return `${FIRST[i % FIRST.length]} ${LAST[Math.floor(i / FIRST.length) % LAST.length]}`; }
export function syntheticPhone(i: number) { return `+55859${String(70000000 + i * 7919).slice(-8)}`; }
