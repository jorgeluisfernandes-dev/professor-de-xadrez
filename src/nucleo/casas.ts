import { Chess, type Square } from 'chess.js';
import type { Grau, PosicaoAula } from './aulas';

// Exercícios de marcar casas: o aluno toca nas casas fracas do adversário.
const lado = (fen: string) => (fen.split(' ')[1] === 'w' ? 'b' : 'w') as 'w' | 'b';
const fileiraDe = (c: string, cor: 'w' | 'b') => (cor === 'w' ? +c[1] : 9 - +c[1]); // vista por quem tem a fraqueza
/** O peão do adversário que ainda pode defender a casa, se existir: coluna vizinha e mais atrás. */
export function peaoQueDefende(fen: string, casa: string): string | null {
  const g = new Chess(fen), cor = lado(fen), alvo = fileiraDe(casa, cor), col = casa.charCodeAt(0);
  const c = [col - 1, col + 1].filter((x) => x >= 97 && x <= 104).flatMap((x) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => String.fromCharCode(x) + n)).filter((q) => { const p = g.get(q as Square); return p?.type === 'p' && p.color === cor && fileiraDe(q, cor) < alvo; });
  return c.sort((a, b) => fileiraDe(b, cor) - fileiraDe(a, cor))[0] ?? null;
}
/** Casa do campo adversário que nenhum peão dele pode mais defender, mesmo que não seja a principal da posição. */
export const tambemFraca = (fen: string, casa: string) => { const f = fileiraDe(casa, lado(fen)); return f >= 3 && f <= 4 && !peaoQueDefende(fen, casa); };
export interface Conferencia { certas: string[]; outras: string[]; erradas: string[]; faltam: number; grau: Grau }
export function conferirCasas(p: PosicaoAula, marcadas: string[]): Conferencia {
  const alvo = p.casas!, certas = marcadas.filter((c) => alvo.includes(c)), fora = marcadas.filter((c) => !alvo.includes(c)), outras = fora.filter((c) => tambemFraca(p.fen, c)), erradas = fora.filter((c) => !outras.includes(c));
  const faltam = alvo.length - certas.length;
  return { certas, outras, erradas, faltam, grau: !faltam && !erradas.length ? 'otimo' : certas.length && erradas.length < 2 ? 'bom' : 'fraco' };
}
const lista = (c: string[]) => (c.length < 2 ? c.join('') : `${c.slice(0, -1).join(', ')} e ${c[c.length - 1]}`);
/** Explica a resposta sem entregar as casas que faltam. */
export function textoCasas(fen: string, r: Conferencia): string {
  const t: string[] = [];
  if (r.certas.length) t.push(`${lista(r.certas)}: certo.`);
  for (const c of r.erradas) { const d = peaoQueDefende(fen, c); t.push(d ? `${c}: o peão de ${d} ainda pode defender esta casa.` : `${c}: esta casa não serve de base para as suas peças.`); }
  if (r.outras.length) t.push(`${lista(r.outras)}: também não ${r.outras.length > 1 ? 'têm' : 'tem'} defesa de peão, mas não é o ponto principal. Não conta como erro.`);
  if (r.faltam) t.push(r.faltam === 1 ? 'Falta marcar uma casa.' : `Faltam ${r.faltam} casas.`);
  return t.join('\n');
}
