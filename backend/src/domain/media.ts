/**
 * Áudios pré-gravados por categoria: a loja sobe vários por categoria e o sistema sorteia um, como uma vendedora
 * mandando "vou conferir no estoque" no WhatsApp. Cada categoria tem um gatilho fixo.
 */
export const AUDIO_CATEGORIES = {
  saudacao: { label: 'Saudação', trigger: 'Primeira resposta de uma conversa nova' },
  conferindo_estoque: { label: 'Vou conferir no estoque', trigger: 'Quando a IA consulta o estoque' },
  enviando_foto: { label: 'Vou te mandar a foto', trigger: 'Antes de a IA enviar foto de produto' },
  fechamento: { label: 'Fechamento', trigger: 'Quando a IA reserva o aparelho ou passa o pix' },
  follow_up: { label: 'Follow-up', trigger: 'Etapa "Enviar áudio" do fluxo de recuperação' },
  chamando_equipe: { label: 'Chamando a equipe', trigger: 'Quando a conversa vai para uma pessoa' },
} as const;
export type AudioCategory = keyof typeof AUDIO_CATEGORIES;
export const isAudioCategory = (c: unknown): c is AudioCategory => typeof c === 'string' && c in AUDIO_CATEGORIES;
/** a mesma categoria não repete na mesma conversa dentro deste prazo (áudio repetido soa robótico) */
export const AUDIO_REPEAT_MS = 6 * 60 * 60_000;
export const AUDIO_MAX_BYTES = 2 * 1024 * 1024;
export const AUDIO_MIMES = ['audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/webm', 'audio/aac'];
export const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_MAX_BYTES = 1024 * 1024;

/** Etiquetas de conversa: cores da paleta do app. */
export const TAG_COLORS = ['var(--act)', 'var(--bl)', 'var(--or)', 'var(--rd)', 'var(--pu)', 'var(--mu)'];

/** "Oi!\n\nTemos sim…" → bolhas separadas (no máximo 3), como uma pessoa mandando várias mensagens curtas. */
export function splitBubbles(text: string, max = 3): string[] {
  const parts = text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  if (parts.length <= max) return parts.length ? parts : [text.trim()];
  return [...parts.slice(0, max - 1), parts.slice(max - 1).join('\n\n')];
}
