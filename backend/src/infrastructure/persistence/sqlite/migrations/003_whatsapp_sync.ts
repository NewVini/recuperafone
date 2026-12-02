/**
 * 003: conversas espelhadas do WhatsApp (histórico do chip, celular da loja). Enquanto `imported_at` estiver
 * preenchido a conversa fica fora das filas e follow-ups automáticos: só volta ao fluxo quando o cliente escrever.
 */
export const up = `
ALTER TABLE conversations ADD COLUMN imported_at INTEGER;
`;
