/**
 * 017: loja que já conectou o Google Agenda ou o Calendly passa a ter a IA marcando pela agenda. Antes, conectar a agenda
 * não ligava "A IA marca reuniões": a IA seguia o contexto do negócio e oferecia horários inventados.
 */
export const up = `
UPDATE agenda SET rules_json = json_set(rules_json, '$.enabled', json('true'))
WHERE COALESCE(json_extract(rules_json, '$.enabled'), 0) = 0
  AND (json_extract(google_json, '$.status') = 'ok' OR json_extract(calendly_json, '$.tokenEnc') IS NOT NULL);
`;
