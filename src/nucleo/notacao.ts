import { Chess, type Move } from 'chess.js';
export const NOME: Record<string, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
const LETRA: Record<string, string> = { N: 'C', B: 'B', R: 'T', Q: 'D', K: 'R' };
export type Notacao = 'pt' | 'en';
let notacao: Notacao = 'pt';
export const usarNotacao = (n: Notacao) => { notacao = n; };
/** Cf3 em vez de Nf3, conforme a preferência. */
export const san = (s: string) => (notacao === 'en' ? s : s.replace(/[NBRQK]/g, (c) => LETRA[c]));
export const fem = (t: string) => t === 'q' || t === 'r';
export const o = (t: string) => `${fem(t) ? 'a' : 'o'} ${NOME[t]}`;
export const um = (t: string) => `${fem(t) ? 'uma' : 'um'} ${NOME[t]}`;
export const seu = (t: string) => `${fem(t) ? 'sua' : 'seu'} ${NOME[t]}`;
export const pelo = (t: string) => `${fem(t) ? 'pela' : 'pelo'} ${NOME[t]}`;
export const doo = (t: string) => `${fem(t) ? 'da' : 'do'} ${NOME[t]}`;

export function uciParaMove(g: Chess, uci: string): Move { return g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); }
/** Sequência com números de lance: "12. Cf3 d5 13. exd5". */
export function sequencia(fen: string, ucis: string[], max = 6): string {
  const g = new Chess(fen); const p: string[] = [];
  for (const [i, u] of ucis.slice(0, max).entries()) {
    const n = g.moveNumber(), b = g.turn() === 'w';
    let m; try { m = uciParaMove(g, u); } catch { break; }
    p.push((b ? `${n}. ` : i === 0 ? `${n}... ` : '') + san(m.san));
  }
  return p.join(' ');
}
/** Texto para leitura em voz alta: "cavalo efe 3". */
export function falado(m: Move): string {
  if (m.san.startsWith('O-O-O')) return 'roque grande'; if (m.san.startsWith('O-O')) return 'roque pequeno';
  return `${NOME[m.piece]} ${m.captured ? 'captura em' : 'para'} ${m.to}` + (m.promotion ? `, promove a ${NOME[m.promotion]}` : '') + (m.san.endsWith('#') ? ', xeque-mate' : m.san.endsWith('+') ? ', xeque' : '');
}
export function falarTexto(t: string): string {
  return t.replace(/\b(\d+)\.(\.\.)?\s*/g, '').replace(/\b([RDTBC])([a-h]?[1-8]?)(x?)([a-h][1-8])/g, (_, p, _d, x, c) => `${{ R: 'rei', D: 'dama', T: 'torre', B: 'bispo', C: 'cavalo' }[p as 'R']} ${x ? 'captura ' : ''}${c}`)
    .replace(/\b([a-h])x([a-h][1-8])/g, '$1 captura $2').replace(/O-O-O/g, 'roque grande').replace(/O-O/g, 'roque pequeno').replace(/#/g, ' mate').replace(/\+/g, ' xeque');
}
