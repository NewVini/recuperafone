// No lugar do pino: o motor usa o próprio registro (nada de dados de conversa em arquivo ou na saída padrão).
const l = { level: 'silent', child: () => l, trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {} };
const pino = () => l;
pino.stdTimeFunctions = { isoTime: () => '' };
export default pino;
export { pino };
