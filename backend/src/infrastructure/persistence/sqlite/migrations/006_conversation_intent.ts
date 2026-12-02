/** 006: intenção detectada na conversa (ex.: comprar_celular), usada nas condições do flow builder. */
export const up = `
ALTER TABLE conversations ADD COLUMN intent TEXT;
`;
