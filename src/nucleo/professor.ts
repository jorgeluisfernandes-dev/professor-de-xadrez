import { Chess, type Color, type Square, type PieceSymbol } from 'chess.js';
import { chance, type Nota } from './avaliacao';
import { NOME, doo, o, pelo, san, sequencia, seu, um, uciParaMove, fem } from './notacao';

export const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export type Tema = 'mateIn1' | 'mateIn2' | 'mateIn3' | 'mateSofrido' | 'hangingPiece' | 'fork' | 'combinacao' | 'chancePerdida' | 'posicional';

export interface Explicacao { tema: Tema; problema: string; melhor: string; dicas: [string, string, string]; materialPerdido: number }

const outra = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/** Saldo de material do jogador ao fim de uma sequência, parando em posição calma. */
export function saldo(fen: string, ucis: string[], cor: Color, max = 10): { saldo: number; perdas: PieceSymbol[]; ganhos: PieceSymbol[] } {
  const g = new Chess(fen); let s = 0, perdas: PieceSymbol[] = [], ganhos: PieceSymbol[] = [];
  let calmo = { saldo: 0, perdas: [] as PieceSymbol[], ganhos: [] as PieceSymbol[] };
  for (let i = 0; i < Math.min(max, ucis.length); i++) {
    let m; try { m = uciParaMove(g, ucis[i]); } catch { break; }
    const meu = m.color === cor;
    if (m.captured) { s += (meu ? 1 : -1) * VALOR[m.captured]; (meu ? ganhos : perdas).push(m.captured); }
    if (m.promotion) s += (meu ? 1 : -1) * (VALOR[m.promotion] - 1);
    const prox = ucis[i + 1]; let captura = false;
    if (prox) { const alvo = g.get(prox.slice(2, 4) as Square); captura = !!alvo || prox.length === 5; }
    if (!captura && !g.isCheck()) calmo = { saldo: s, perdas: [...perdas], ganhos: [...ganhos] };
  }
  return calmo;
}

/** Descreve o material líquido trocado: "a dama", "uma torre por um bispo". */
function descreverPerda(perdas: PieceSymbol[], ganhos: PieceSymbol[]): string {
  const p = [...perdas], g = [...ganhos];
  for (let i = p.length - 1; i >= 0; i--) { const j = g.findIndex((x) => VALOR[x] === VALOR[p[i]]); if (j >= 0) { g.splice(j, 1); p.splice(i, 1); } }
  const lista = (xs: PieceSymbol[]) => {
    const c = new Map<PieceSymbol, number>(); xs.sort((a, b) => VALOR[b] - VALOR[a]).forEach((x) => c.set(x, (c.get(x) ?? 0) + 1));
    const t = [...c].map(([x, n]) => n === 1 ? (x === 'q' ? 'a dama' : um(x)) : `${n === 2 ? (fem(x) ? 'duas' : 'dois') : n} ${x === 'p' ? 'peões' : NOME[x] + 's'}`);
    return t.length > 1 ? t.slice(0, -1).join(', ') + ' e ' + t.at(-1) : t[0];
  };
  if (!p.length) return ''; return lista(p) + (g.length ? ` por ${lista(g)}` : '');
}

/** Peças de `cor` que podem ser capturadas com vantagem pelo adversário. */
export function pecasPenduradas(g: Chess, cor: Color): { casa: Square; tipo: PieceSymbol; por: Square }[] {
  const r: { casa: Square; tipo: PieceSymbol; por: Square }[] = [];
  for (const lin of g.board()) for (const p of lin) {
    if (!p || p.color !== cor || p.type === 'k') continue;
    const at = g.attackers(p.square, outra(cor)); if (!at.length) continue;
    const menor = at.sort((a, b) => VALOR[g.get(a)!.type] - VALOR[g.get(b)!.type])[0];
    const defendida = g.attackers(p.square, cor).length > 0;
    if (g.get(menor)!.type === 'k' && defendida) continue;
    if (!defendida || VALOR[g.get(menor)!.type] < VALOR[p.type]) r.push({ casa: p.square, tipo: p.type, por: menor });
  }
  return r.sort((a, b) => VALOR[b.tipo] - VALOR[a.tipo]);
}

/** Alvos de valor atacados pela peça que acabou de chegar em `casa`. */
export function alvos(g: Chess, casa: Square): { casa: Square; tipo: PieceSymbol }[] {
  const peca = g.get(casa); if (!peca) return []; const r: { casa: Square; tipo: PieceSymbol }[] = [];
  for (const lin of g.board()) for (const p of lin) {
    if (!p || p.color === peca.color || !g.attackers(p.square, peca.color).includes(casa)) continue;
    const solto = g.attackers(p.square, p.color).length === 0;
    if (p.type === 'k' || VALOR[p.type] > VALOR[peca.type] || (solto && p.type !== 'p')) r.push({ casa: p.square, tipo: p.type });
  }
  return r.sort((a, b) => VALOR[b.tipo] - VALOR[a.tipo]);
}
const listaAlvos = (a: { casa: Square; tipo: PieceSymbol }[]) => a.slice(0, 3).map((x) => `${o(x.tipo)} em ${x.casa}`).join(' e ').replace(/ e (?=.* e )/, ', ');

/** Garfo só é afirmado quando a peça ataca dois alvos E a sequência do motor confirma o ganho. */
function garfo(fen: string, uci: string, resto: string[]): { alvos: { casa: Square; tipo: PieceSymbol }[]; peca: PieceSymbol } | null {
  const g = new Chess(fen); const m = uciParaMove(g, uci); const a = alvos(g, m.to); if (a.length < 2) return null;
  const g2 = new Chess(g.fen()); let casa: Square = m.to;
  for (const [i, u] of resto.slice(0, 5).entries()) {
    let x; try { x = uciParaMove(g2, u); } catch { return null; }
    if (i % 2 === 1 && x.from === casa) { if (x.captured && a.some((y) => y.casa === x.to)) return { alvos: a, peca: m.piece }; casa = x.to; }
    if (i % 2 === 0 && x.to === casa) return null;
  }
  return null;
}

export interface Entrada {
  fen: string; jogado: string;
  melhorNota: Nota; melhorPv: string[];
  jogadoNota: Nota; jogadoPv: string[]; // começa pelo próprio lance jogado
}

export function explicar(e: Entrada): Explicacao {
  const antes = new Chess(e.fen), cor = antes.turn();
  const depois = new Chess(e.fen); const mv = uciParaMove(depois, e.jogado);
  const resposta = e.jogadoPv[1], refut = e.jogadoPv.slice(1);
  const sJogado = saldo(e.fen, e.jogadoPv, cor), sMelhor = saldo(e.fen, e.melhorPv, cor);
  const liquido = sMelhor.saldo - sJogado.saldo;
  const seqRef = refut.length ? sequencia(depois.fen(), refut, 5) : '';
  let tema: Tema = 'posicional', problema = '';

  const mateMelhor = e.melhorNota.mate !== null && e.melhorNota.mate > 0;
  const mateContra = e.jogadoNota.mate !== null && e.jogadoNota.mate < 0;
  const jaLevavaMate = e.melhorNota.mate !== null && e.melhorNota.mate < 0;
  if (mateContra && !jaLevavaMate) {
    const n = -e.jogadoNota.mate!; tema = 'mateSofrido';
    problema = `${san(mv.san)} permite xeque-mate em ${n}: ${seqRef}.`;
  } else if (mateMelhor && !(e.jogadoNota.mate !== null && e.jogadoNota.mate > 0)) {
    const n = e.melhorNota.mate!; tema = n === 1 ? 'mateIn1' : n === 2 ? 'mateIn2' : 'mateIn3';
    problema = n === 1 ? 'Havia xeque-mate em um lance, e ele passou.' : `Havia uma sequência de xeque-mate em ${n} lances, e ela passou.`;
    if (sJogado.saldo <= -2) problema += ` Além disso, o lance perde ${descreverPerda(sJogado.perdas, sJogado.ganhos)}.`;
  } else if (resposta && sJogado.saldo <= -1 && liquido >= 1) {
    const g = new Chess(depois.fen()); const r = uciParaMove(g, resposta);
    const perda = descreverPerda(sJogado.perdas, sJogado.ganhos) || 'material';
    if (r.captured) {
      tema = 'hangingPiece'; const alvoCasa = r.isEnPassant() ? ((r.to[0] + r.from[1]) as Square) : r.to;
      const defensores = depois.attackers(alvoCasa, cor);
      if (alvoCasa === mv.to) problema = `${maius(seu(mv.promotion ?? mv.piece))} em ${mv.to} pode ser capturad${fem(mv.promotion ?? mv.piece) ? 'a' : 'o'} ${pelo(r.piece)} de ${r.from}` + (defensores.length ? `. A recaptura não compensa: você perde ${perda}.` : `, e nada ${fem(mv.piece) ? 'a' : 'o'} defende.`);
      else {
        const eraDefensor = antes.get(alvoCasa)?.color === cor && antes.attackers(alvoCasa, cor).includes(mv.from) && !depois.attackers(alvoCasa, cor).includes(mv.to);
        const jaAtacada = antes.attackers(alvoCasa, outra(cor)).includes(r.from);
        if (eraDefensor) problema = `Ao sair de ${mv.from}, ${seu(mv.piece)} deixou de proteger ${o(r.captured)} em ${alvoCasa}. O adversário captura com ${o(r.piece)} de ${r.from}.`;
        else if (jaAtacada) problema = `${maius(o(r.piece))} de ${r.from} já ameaçava ${seu(r.captured)} em ${alvoCasa}, e o lance não respondeu à ameaça.`;
        else problema = `O lance permite capturar ${seu(r.captured)} em ${alvoCasa} com ${o(r.piece)} de ${r.from}.`;
        if (!problema.includes('perde')) problema += ` Você perde ${perda}.`;
      }
    } else {
      const f = garfo(depois.fen(), resposta, refut.slice(1));
      if (f) { tema = 'fork'; problema = `Depois de ${san(r.san)}, ${o(f.peca)} ataca ao mesmo tempo ${listaAlvos(f.alvos)}. É um garfo, e você perde ${perda}.`; }
      else { tema = 'combinacao'; problema = `Depois de ${san(r.san)}, você perde ${perda} em poucos lances: ${seqRef}.`; }
    }
  } else if (sMelhor.saldo >= 1 && liquido >= 1) {
    tema = 'chancePerdida'; const g = new Chess(e.fen); const m = uciParaMove(g, e.melhorPv[0]);
    const ganho = descreverPerda(sMelhor.ganhos, sMelhor.perdas) || 'material';
    if (m.captured) tema = 'hangingPiece'; else if (garfo(e.fen, e.melhorPv[0], e.melhorPv.slice(1))) tema = 'fork';
    problema = `O lance não perde peça, mas deixou passar a chance de ganhar ${ganho}.`;
  } else problema = posicional(antes, mv.san, mv.piece, mv.from, cor, seqRef);

  return { tema, problema, melhor: porque(e, sMelhor, cor, tema === 'mateSofrido' ? 'evita o xeque-mate' : sJogado.saldo <= -1 && liquido >= 1 ? 'evita a perda de material' : 'mantém a posição mais sólida'), dicas: dicas(e, tema, cor), materialPerdido: Math.max(0, Math.min(liquido, -sJogado.saldo)) };
}
const maius = (s: string) => s[0].toUpperCase() + s.slice(1);

function posicional(antes: Chess, s: string, peca: PieceSymbol, de: Square, cor: Color, seq: string): string {
  const inicio = antes.moveNumber() <= 12, casaInicial = cor === 'w' ? '1' : '8';
  const roque = antes.getCastlingRights(cor); let t = '';
  if (peca === 'k' && (roque.k || roque.q) && !s.startsWith('O-O')) t = 'Mover o rei agora tira o direito ao roque e o deixa exposto no centro.';
  else if (inicio && peca === 'q') t = 'A dama saiu cedo: ela pode ser perseguida enquanto o adversário desenvolve as peças.';
  else if (peca === 'p' && antes.get((cor === 'w' ? 'g1' : 'g8') as Square)?.type === 'k' && 'fgh'.includes(de[0])) t = 'Avançar os peões na frente do rei abre caminho para o ataque adversário.';
  else if (inicio && peca !== 'p' && de[1] !== casaInicial) t = 'Você moveu uma peça que já estava em jogo; na abertura, isso atrasa o desenvolvimento das outras.';
  else if (inicio && peca === 'p' && !'cdef'.includes(de[0])) t = 'Esse avanço de peão não ajuda no centro nem no desenvolvimento das peças.';
  else t = 'O lance não perde material de imediato, mas entrega a iniciativa ao adversário.';
  return t + (seq ? ` Uma continuação provável: ${seq}.` : '');
}

/** Por que o melhor lance é bom. Só afirma o que o código conferiu no tabuleiro. */
export function porque(e: Pick<Entrada, 'fen' | 'melhorNota' | 'melhorPv'>, s = saldo(e.fen, e.melhorPv, new Chess(e.fen).turn()), cor = new Chess(e.fen).turn(), reserva = 'mantém a posição mais sólida'): string {
  const antes = new Chess(e.fen), g = new Chess(e.fen); const m = uciParaMove(g, e.melhorPv[0]); const l = san(m.san); const r: string[] = [];
  if (m.san.endsWith('#')) return `${l} é xeque-mate.`;
  if (e.melhorNota.mate !== null && e.melhorNota.mate > 0) return `${l} leva ao xeque-mate em ${e.melhorNota.mate}: ${sequencia(e.fen, e.melhorPv, 7)}.`;
  const f = garfo(e.fen, e.melhorPv[0], e.melhorPv.slice(1));
  if (f) r.push(`ataca ao mesmo tempo ${listaAlvos(f.alvos)}, um garfo`);
  if (s.saldo >= 1) r.push(`ganha ${descreverPerda(s.ganhos, s.perdas) || 'material'}`);
  const pend = pecasPenduradas(antes, cor), aindaPend = pecasPenduradas(g, cor);
  for (const p of pend.filter((x) => x.tipo !== 'p').slice(0, 2)) {
    if (p.casa === m.from) { if (m.to !== p.por && !aindaPend.some((x) => x.casa === m.to)) r.push(`tira ${o(p.tipo)} do ataque ${doo(antes.get(p.por)!.type)} de ${p.por}`); }
    else if (g.get(p.casa)?.color === cor && !aindaPend.some((x) => x.casa === p.casa)) r.push(m.to === p.por ? `captura quem atacava ${seu(p.tipo)} em ${p.casa}` : `resolve o ataque contra ${seu(p.tipo)} em ${p.casa}`);
  }
  if (!r.length && reserva.startsWith('evita')) r.push(reserva);
  else if (!r.length) {
    if (m.san.startsWith('O-O')) r.push('coloca o rei em segurança e traz a torre para o jogo');
    const a = alvos(g, m.to).filter((x) => x.tipo !== 'k'); const peso = !pecasPenduradas(g, cor).some((x) => x.casa === m.to);
    if (a.length && peso) r.push(`ameaça ${o(a[0].tipo)} em ${a[0].casa}`);
    if (antes.moveNumber() <= 12 && 'nb'.includes(m.piece) && m.from[1] === (cor === 'w' ? '1' : '8')) r.push(`desenvolve ${o(m.piece)}`);
    if (m.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(m.to)) r.push('disputa o centro');
    if (m.san.endsWith('+') && !r.length) r.push('dá xeque e obriga o adversário a responder');
  }
  const seq = e.melhorPv.length > 1 ? ` Sequência: ${sequencia(e.fen, e.melhorPv, 5)}.` : '';
  return (r.length ? `${l} ${r.slice(0, 2).join(f ? ', e ' : ' e ')}.` : `${l} ${reserva}.`) + seq;
}

function dicas(e: Entrada, tema: Tema, cor: Color): [string, string, string] {
  const g = new Chess(e.fen); const m = uciParaMove(g, e.melhorPv[0]);
  const pend = pecasPenduradas(new Chess(e.fen), cor).filter((x) => x.tipo !== 'p');
  let um1: string;
  if (tema.startsWith('mateIn')) um1 = 'Procure xeques. O rei adversário está em perigo.';
  else if (tema === 'mateSofrido') um1 = 'Cuidado com o seu rei: antes de atacar, veja que xeque o adversário tem.';
  else if (m.captured) um1 = 'Há uma captura boa nesta posição. Veja quais peças adversárias estão sem defesa.';
  else if (alvos(g, m.to).length >= 2) um1 = 'Um único lance pode atacar duas coisas ao mesmo tempo.';
  else if (pend.length) um1 = `Uma peça sua está ameaçada: olhe para ${seu(pend[0].tipo)}.`;
  else if (m.san.startsWith('O-O')) um1 = 'Pense na segurança do seu rei.';
  else um1 = 'Antes de jogar, pergunte: o que o adversário ameaça? Que peça minha está mal colocada?';
  return [um1, `A peça que deve jogar é ${o(m.piece)} de ${m.from}.`, `Leve ${o(m.piece)} para ${m.to}.`];
}

export const resumoChance = (a: Nota, b: Nota) => `Sua chance de vencer, segundo o computador, caiu de ${Math.round(chance(a))}% para ${Math.round(chance(b))}%.`;

/** Dicas em três graus para qualquer posição, a pedido do aluno. */
export function dicasPara(fen: string, melhorNota: Nota, pv: string[]): [string, string, string] {
  const tema: Tema = melhorNota.mate !== null && melhorNota.mate > 0 ? 'mateIn1' : 'posicional';
  return dicas({ fen, jogado: pv[0], melhorNota, melhorPv: pv, jogadoNota: melhorNota, jogadoPv: pv }, tema, new Chess(fen).turn());
}
