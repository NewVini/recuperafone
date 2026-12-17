/**
 * 021: todo chip sem dono passa a apontar pra dona da loja.
 *
 * Depois que o escopo passou a valer pra dona também (cada chip só é visto pelo dono + quem receber por
 * transferência), um chip sem `owner_user_id` sumiria da listagem; a dona herda esses chips enquanto ela não
 * atribuir manualmente a outra pessoa pelo painel.
 *
 * Observação: a migração escolhe só UM dos owners por tenant (o mais antigo) — se a loja tem várias donas,
 * vale ajustar depois no painel.
 */
export const up = `
UPDATE whatsapp_instances
SET owner_user_id = (
  SELECT u.id FROM users u
  WHERE u.tenant_id = whatsapp_instances.tenant_id
    AND u.role = 'owner'
    AND (u.disabled_at IS NULL)
  ORDER BY u.created_at
  LIMIT 1
)
WHERE owner_user_id IS NULL
  AND EXISTS (SELECT 1 FROM users u WHERE u.tenant_id = whatsapp_instances.tenant_id AND u.role = 'owner' AND (u.disabled_at IS NULL));
`;
