import { Chess } from 'chess.js';
import { chance, classificar, type Nota, type Veredito } from './avaliacao';
import type { Linha, Motor } from './motor';
import { explicar, saldo, type Explicacao } from './professor';

export interface Julgamento extends Veredito { fen: string; jogado: string; melhor: Linha; feito: Linha; explicacao: Explicacao | null; aceitos: string[] }
export const PROF = 14, TEMPO = 1200;

export const analisarPosicao = (motor: Motor, fen: string, prof = PROF, tempo = TEMPO) => motor.analisar(fen, { prof, tempo, linhas: 3 });

/** Avalia um lance comparando-o com o melhor, na mesma posição e na mesma profundidade. */
export async function julgar(motor: Motor, fen: string, uci: string, previa?: Linha[], prof = PROF, tempo = TEMPO): Promise<Julgamento> {
  const linhas = previa?.length ? previa : await analisarPosicao(motor, fen, prof, tempo);
  const g = new Chess(fen); const m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  let feito = linhas.find((l) => l.uci === uci);
  if (g.isCheckmate()) feito = { uci, pv: [uci], prof, cp: 0, mate: 1 };
  else if (g.isDraw() || g.isStalemate()) feito = { uci, pv: [uci], prof, cp: 0, mate: null };
  if (!feito) feito = (await motor.analisar(fen, { prof: Math.max(8, linhas[0].prof), tempo, somente: [uci] }))[0];
  let melhor = linhas[0];
  if (feito.mate !== null && feito.mate > 0 && !(melhor.mate !== null && melhor.mate > 0)) melhor = feito;
  // A busca concentrada no lance jogado pode descobrir que ele era tão bom quanto o "melhor".
  if (chance(feito) > chance(melhor)) melhor = { ...feito };
  melhor = maisNatural(fen, melhor, linhas);
  let explicacao: Explicacao | null = null;
  const base = classificar(melhor, feito);
  if (feito.uci !== melhor.uci) explicacao = explicar({ fen, jogado: m.lan, melhorNota: melhor, melhorPv: melhor.pv, jogadoNota: feito, jogadoPv: feito.pv });
  const v = explicacao ? classificar(melhor, feito, explicacao.materialPerdido) : base;
  return { ...v, fen, jogado: uci, melhor, feito, explicacao, aceitos: linhas.filter((l) => equivalente(melhor, l)).map((l) => l.uci) };
}

/** Entre lances praticamente iguais, na abertura, ensina o mais natural: roque, depois desenvolver peça. */
function maisNatural(fen: string, melhor: Linha, linhas: Linha[]): Linha {
  const g = new Chess(fen); const cor = g.turn(); if (g.moveNumber() > 14 || melhor.mate !== null || saldo(fen, melhor.pv, cor).saldo >= 1) return melhor;
  const nota = (l: Linha) => { const m = g.moves({ verbose: true }).find((x) => x.lan === l.uci); if (!m) return 0; return m.san.startsWith('O-O') ? 3 : 'nb'.includes(m.piece) && m.from[1] === (cor === 'w' ? '1' : '8') ? 2 : m.piece === 'p' && 'de'.includes(m.to[0]) ? 1 : 0; };
  return linhas.filter((l) => chance(melhor) - chance(l) <= 2).reduce((a, b) => (nota(b) > nota(a) ? b : a), melhor);
}

/** Lance quase tão bom quanto o melhor também conta como acerto. Se havia mate, precisa ser mate. */
export function equivalente(melhor: Nota, outro: Nota): boolean {
  if (melhor.mate !== null && melhor.mate > 0) return outro.mate !== null && outro.mate > 0 && outro.mate <= melhor.mate + 1;
  return chance(melhor) - chance(outro) < 3 && classificar(melhor, outro).perdaCp < 150;
}
