/** 005: desenho do flow builder de filas e regras (blocos e setas). As filas compiladas continuam na tabela queues. */
export const up = `
CREATE TABLE flows (tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE, graph_json TEXT NOT NULL, updated_at INTEGER NOT NULL);
`;
