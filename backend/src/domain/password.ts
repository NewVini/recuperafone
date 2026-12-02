/** Política de senha forte (regra de domínio). */
export function passwordPolicyError(pw: string): string | null {
  if (typeof pw !== 'string' || pw.length < 8) return 'A senha precisa de pelo menos 8 caracteres';
  if (pw.length > 128) return 'Senha longa demais';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) return 'Use letras maiúsculas, minúsculas e números';
  return null;
}
