import { DomainError } from './errors';
import { parseBRL } from './money';

/** Parser CSV (RFC 4180 + detecção de ; ou ,) e mapeamento automático de colunas do estoque. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : (firstLine.includes('\t') ? '\t' : ',');
  const rows: string[][] = [];
  let row: string[] = []; let field = ''; let q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); if (row.some((c) => c.trim() !== '')) rows.push(row); }
  return rows;
}

export type ProductColumn = 'name' | 'sku' | 'price' | 'stock' | 'variant' | 'color' | 'size';
/** Ordem importa: "tam_cor" é uma variação combinada (precisa de revisão), não só tamanho. */
const SYNONYMS: Record<ProductColumn, RegExp> = {
  variant: /^(varia[çc][ãa]o|grade|tam(anho)?[_ /-]?cor|cor[_ /-]?tam(anho)?)$/i,
  name: /^(nome|produto|descri[çc][ãa]o|item|title|name|product)/i,
  sku: /^(sku|c[óo]d(igo)?|ref(er[êe]ncia)?|id)/i,
  price: /^(pre[çc]o|valor|price|pre[çc]o de venda)/i,
  stock: /^(estoque|qtd|quantidade|saldo|stock|qty|dispon[íi]vel)/i,
  color: /^(cor|color)/i,
  size: /^(tamanho|tam|numera[çc][ãa]o|size)/i,
};

export function autoMapColumns(headers: string[]): Partial<Record<ProductColumn, number>> {
  const map: Partial<Record<ProductColumn, number>> = {};
  headers.forEach((h, idx) => {
    const k = (Object.keys(SYNONYMS) as ProductColumn[]).find((c) => map[c] == null && SYNONYMS[c].test(h.trim()));
    if (k) map[k] = idx;
  });
  return map;
}

export interface ImportedProduct { name: string; model: string; sku: string; priceCents: number; stock: number; line: number }
export interface ImportResult { items: ImportedProduct[]; errors: { line: number; message: string }[]; mapping: Partial<Record<ProductColumn, number>>; headers: string[] }

export function importProductsCsv(text: string, maxRows = 5000): ImportResult {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new DomainError('VALIDATION', 'Planilha vazia ou sem cabeçalho');
  if (rows.length - 1 > maxRows) throw new DomainError('VALIDATION', `Máximo de ${maxRows} linhas por importação`);
  const headers = rows[0].map((h) => h.trim());
  const mapping = autoMapColumns(headers);
  if (mapping.name == null || mapping.sku == null) throw new DomainError('VALIDATION', 'Não encontrei as colunas de nome e SKU', { headers });
  const items: ImportedProduct[] = []; const errors: { line: number; message: string }[] = [];
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const base = (r[mapping.name!] ?? '').trim();
    const extra = [mapping.variant != null ? r[mapping.variant] : '', mapping.color != null ? r[mapping.color] : '', mapping.size != null ? r[mapping.size] : ''].map((s) => (s ?? '').trim()).filter(Boolean);
    const name = [base, ...extra].join(' ').slice(0, 120);
    const sku = (r[mapping.sku!] ?? '').trim().toUpperCase().slice(0, 40);
    const priceCents = mapping.price != null ? parseBRL(r[mapping.price] ?? '') : 0;
    const stock = mapping.stock != null ? Number(String(r[mapping.stock] ?? '0').replace(/\D/g, '') || '0') : 0;
    if (!name || !sku) { errors.push({ line, message: 'Nome ou SKU vazio' }); return; }
    if (!Number.isFinite(priceCents) || priceCents < 0) { errors.push({ line, message: 'Preço inválido' }); return; }
    if (!Number.isInteger(stock) || stock < 0) { errors.push({ line, message: 'Estoque inválido' }); return; }
    items.push({ name, model: base.slice(0, 120), sku, priceCents, stock, line });
  });
  return { items, errors, mapping, headers };
}

/** Colunas reconhecidas para a tela de importação (cabeçalho → campo; variação combinada pede revisão). */
export const COLUMN_LABEL: Record<ProductColumn, string> = { name: 'Produto', sku: 'SKU', price: 'Preço', stock: 'Quantidade', variant: 'Variação', color: 'Cor', size: 'Tamanho' };
export function recognizedColumns(r: ImportResult) {
  return (Object.entries(r.mapping) as [ProductColumn, number][]).sort((a, b) => a[1] - b[1])
    .map(([field, idx]) => ({ header: r.headers[idx], field, label: COLUMN_LABEL[field], review: field === 'variant' }));
}
export function countModels(items: ImportedProduct[]) { return new Set(items.map((i) => i.model.toLowerCase())).size; }
