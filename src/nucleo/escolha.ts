import { Chess } from 'chess.js';
import type { Aula, Curso, Grau, PosicaoAula } from './aulas';
import { chance } from './avaliacao';
import type { Motor } from './motor';
import { julgar } from './julgar';
import { amanha } from './cartoes';
import { memoria, novoSrs, agendar, type Nota4 } from './memoria';
import { resumoChance } from './professor';

// Exercícios de escolha: na abertura há lances ótimos, bons e fracos, e cada um merece a sua explicação.
export interface Avaliado { lance: string; grau: Grau; texto: string; linha: string[] }
export const NOME_GRAU: Record<Grau, string> = { otimo: 'Ótimo', bom: 'Bom', fraco: 'Fraco' };
/** Quanto a chance de vitória pode cair, em pontos, para um lance não previsto ainda ser bom. */
export const TOLERANCIA = 7;

/** Lance previsto na aula usa a explicação da aula. Os outros são comparados com o melhor lance do computador. */
export async function avaliar(motor: Motor, p: PosicaoAula, uci: string): Promise<Avaliado> {
  const o = p.opcoes!.find((x) => x.lance === uci); if (o) return { lance: uci, grau: o.grau, texto: o.texto, linha: o.linha ?? [uci] };
  const g = new Chess(p.fen); g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  if (g.isCheckmate()) return { lance: uci, grau: 'otimo', texto: 'Xeque-mate!', linha: [uci] };
  const j = await julgar(motor, p.fen, uci), linha = j.feito.pv.slice(0, 7);
  const claro = j.queda < 25 && chance(j.feito) >= 60 && !j.explicacao?.materialPerdido && !j.matePerdido; // deixou passar o melhor, mas segue com vantagem clara
  if (claro && j.queda >= TOLERANCIA) return { lance: uci, grau: 'bom', linha, texto: 'Este lance não está na aula. Você continua com vantagem clara, mas deixou passar uma chance maior.' };
  if (j.queda < TOLERANCIA && j.classe !== 'erro' && j.classe !== 'capivarada') return { lance: uci, grau: 'bom', linha, texto: `Este lance não está na aula, mas é jogável: o computador o considera ${j.queda < 2.5 ? 'tão bom quanto os melhores' : 'só um pouco abaixo dos melhores'}.` };
  return { lance: uci, grau: 'fraco', linha, texto: [j.explicacao?.problema ?? 'Este lance deixa o jogo do adversário mais fácil.', resumoChance(j.melhor, j.feito)].join('\n') };
}

/** Na revisão: lance bom volta antes que o ótimo, e lance fraco recomeça. */
export const notaDoGrau = (g: Grau, dicas: number, ms: number): Nota4 => (g === 'fraco' ? 'errei' : g === 'bom' || dicas > 1 ? 'dificil' : ms < 8000 && !dicas ? 'facil' : 'bom');
/** Fraco volta amanhã. Bom volta em três dias, para o aluno procurar o ótimo. Ótimo não precisa voltar. Devolve o aviso para a tela. */
export function guardarEscolha(p: PosicaoAula, ref: string, grau: Grau): string | undefined {
  if (p.estilo || grau === 'otimo') return undefined;
  const id = `e:aula:${ref}`, velho = memoria.um('cartoes', id); if (velho && grau === 'bom') return 'Esta posição já está na sua revisão.';
  const due = amanha(); if (grau === 'bom') due.setDate(due.getDate() + 2);
  memoria.salvar('cartoes', { id, tipo: 'exercicio', fen: p.fen, melhor: p.lances[0] ?? '', pv: p.lances, solucao: p.lances, refutacao: [], aceitos: [], problema: '', explicacao: p.quadro, tema: p.abertura ? 'aberturas' : p.objetivo ? 'finais' : 'estrategia', escolha: p, criado: velho?.criado ?? Date.now(), vezes: (velho?.vezes ?? 0) + 1, srs: { ...(velho?.srs.reps ? agendar(velho.srs, 'errei') : novoSrs()), due } });
  return grau === 'bom' ? `Esta posição volta em 3 dias, para você ${p.casas ? 'achar todas as casas' : 'procurar o lance ótimo'}.` : 'Esta posição entrou na sua revisão e volta amanhã.';
}

// ---- O que o aluno já fez e onde mais erra -----------------------------------
export const refDe = (a: Aula, id: string) => `${a.id}:${id}`;
export type Situacao = 'nova' | 'tentada' | 'boa' | 'feita';
/** Situação de cada posição da aula, contando também os acertos na revisão. */
export function situacao(a: Aula): Situacao[] {
  const t = memoria.todos('tentativas').filter((x) => x.tipo === 'aula' || x.tipo === 'revisao');
  return a.posicoes.map((p) => { const r = refDe(a, p.id), meus = t.filter((x) => x.ref === r || x.ref === `e:aula:${r}`), certos = meus.filter((x) => x.ok); return certos.some((x) => x.grau !== 'bom') ? 'feita' : certos.length ? 'boa' : meus.length ? 'tentada' : 'nova'; });
}
type ModuloCurso = Curso['modulos'][number];
export interface Passo { aula: Aula; p: PosicaoAula }
const PESO: Record<Grau, number> = { fraco: 1, bom: 0.4, otimo: 0 };
/** Última nota de cada posição, de 0 (ótimo) a 1 (fraco). Sem nota: nunca tentada. */
function ultimas() {
  const u = new Map<string, { em: number; peso: number }>();
  for (const t of memoria.todos('tentativas')) { if (t.tipo !== 'aula' && t.tipo !== 'revisao') continue; const r = t.ref.replace(/^e:aula:/, ''), v = u.get(r); if (!v || t.em >= v.em) u.set(r, { em: t.em, peso: !t.ok ? 1 : t.grau ? PESO[t.grau] : 0 }); }
  return u;
}
const passos = (m: ModuloCurso): Passo[] => m.aulas.flatMap((aula) => aula.posicoes.filter((p) => p.ponto).map((p) => ({ aula, p })));
/** O princípio em que o aluno mais escolhe lances fracos agora. Precisa de três posições tentadas para valer. */
export function pontoFraco(m: ModuloCurso): { ponto: string; vistas: number; dificeis: number } | null {
  const u = ultimas(), por = new Map<string, number[]>();
  for (const { aula, p } of passos(m)) { const x = u.get(refDe(aula, p.id)); if (x) por.set(p.ponto!, [...(por.get(p.ponto!) ?? []), x.peso]); }
  const c = [...por].filter(([, n]) => n.length >= 3).map(([ponto, n]) => ({ ponto, vistas: n.length, dificeis: n.filter((x) => x > 0).length, media: n.reduce((a, b) => a + b, 0) / n.length })).filter((x) => x.media >= 0.25).sort((a, b) => b.media - a.media)[0];
  return c ? { ponto: c.ponto, vistas: c.vistas, dificeis: c.dificeis } : null;
}
/** Série misturada de um princípio: primeiro o que saiu fraco, depois o que saiu bom, depois posições novas. */
export function serieDoPonto(m: ModuloCurso, ponto: string, max = 6): Passo[] {
  const u = ultimas(), ordem = ({ aula, p }: Passo) => { const x = u.get(refDe(aula, p.id)); return x ? (x.peso === 1 ? 0 : x.peso ? 1 : 3) : 2; };
  return passos(m).filter((x) => x.p.ponto === ponto).map((x, i) => ({ x, o: ordem(x), i })).sort((a, b) => a.o - b.o || a.i - b.i).slice(0, max).map(({ x }) => x);
}
/** A versão mais nova da posição, se o curso foi atualizado depois que ela entrou na revisão. */
export function posicaoAtual(cartaoId: string, guardada: PosicaoAula): PosicaoAula {
  const r = cartaoId.replace(/^e:aula:/, ''), lista = (memoria.todos('prefs') as unknown as Curso[]).filter((c) => c.id.startsWith('curso:'));
  for (const c of lista) for (const m of c.modulos) for (const a of m.aulas) { const p = r.startsWith(`${a.id}:`) && a.posicoes.find((x) => refDe(a, x.id) === r); if (p && (p.opcoes || p.casas)) return p; }
  return guardada;
}
