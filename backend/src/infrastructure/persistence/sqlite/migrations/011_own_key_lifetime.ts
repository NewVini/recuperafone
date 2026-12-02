/**
 * 011: chave de IA própria com liga/desliga (ligado = a chave da loja; desligado = a do sistema) e condições especiais
 * por loja geridas pelo admin: acesso vitalício gratuito e preço mensal personalizado (cobrança manual).
 * Quem já tinha chave própria salva continua usando-a (liga o interruptor).
 */
export const up = `
ALTER TABLE ai_providers ADD COLUMN use_own_key INTEGER NOT NULL DEFAULT 0;
UPDATE ai_providers SET use_own_key = 1 WHERE api_key_enc IS NOT NULL;

ALTER TABLE subscription_billing ADD COLUMN lifetime_at INTEGER;
ALTER TABLE subscription_billing ADD COLUMN lifetime_note TEXT;
ALTER TABLE subscription_billing ADD COLUMN custom_price_cents INTEGER;
`;
