import { Chess } from 'chess.js';
import { memoria, type Base } from './memoria';
import { san } from './notacao';
import { validarFen } from './posicao';

// Cursos particulares: chegam num arquivo que o aluno abre e ficam só no aparelho dele. Nenhum conteúdo de curso mora neste repositório.
/** Nos textos, lances entre chaves ({Qxa2+}) saem na notação escolhida pelo aluno. */
export interface PosicaoAula {
  id: string; nome: string; fen: string; lances: string[]; ideia: string; quadro: string; recusa?: string;
  /** Aberturas: o nome fica sempre à vista; `chegada` são os lances que levam de `inicio` (ou da posição inicial) até `fen`. */
  abertura?: string;
  /** Meio-jogo: o assunto da aula, também sempre à vista. */
  tema?: string;
  /** Exercício de marcar casas: as casas fracas do adversário. Não tem lances. */
  casas?: string[];
  inicio?: string; chegada?: string[]; pergunta?: string;
  /** Exercício de escolha: cada lance previsto tem um grau e a sua explicação. `estilo`: vários caminhos certos, nunca conta como erro. */
  opcoes?: Opcao[]; estilo?: boolean;
  /** Finais: o resultado que o aluno deve buscar, vencer ou empatar. Também vale ao jogar a posição contra o computador. */
  objetivo?: 'v' | 'e';
  /** O princípio treinado, para descobrir onde o aluno mais erra. */
  ponto?: string;
}
/** `linha` é a continuação para mostrar no tabuleiro e começa pelo próprio lance. */
export type Grau = 'otimo' | 'bom' | 'fraco';
export interface Opcao { lance: string; grau: Grau; texto: string; linha?: string[] }
export interface Aula { id: string; nome: string; resumo: string; chamada?: string; intro: string[]; fonte?: { nome: string; autor: string; url: string }; posicoes: PosicaoAula[] }
export interface Curso extends Base { nome: string; modulos: { id: string; nome: string; aulas: Aula[] }[] }
export const textoAula = (t: string) => t.replace(/\{([^}]+)\}/g, (_, s) => san(s));

const PREFIXO = 'curso:';
export const cursos = (): Curso[] => (memoria.todos('prefs') as unknown as Curso[]).filter((c) => c.id.startsWith(PREFIXO));
const ehTexto = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;
export const temFormatoDeCurso = (j: any) => j?.app === 'professor-de-xadrez' && j?.tipo === 'curso';

const mover = (g: Chess, u: string) => g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const casas = (fen: string) => fen.split(' ').slice(0, 2).join(' ');
function conferirOpcoes(p: PosicaoAula) {
  const vistos = new Set<string>();
  for (const o of p.opcoes!) { if (!['otimo', 'bom', 'fraco'].includes(o.grau) || !ehTexto(o.texto) || vistos.has(o.lance) || (o.linha && o.linha[0] !== o.lance)) throw 0; vistos.add(o.lance); const g = new Chess(p.fen); for (const u of o.linha ?? [o.lance]) mover(g, u); }
  if (p.opcoes!.find((o) => o.lance === p.lances[0])?.grau !== 'otimo') throw 0;
}
/** Confere o arquivo inteiro antes de guardar: textos, posições e cada lance das soluções. */
export function lerCurso(j: any): Omit<Curso, 'em'> {
  if (!temFormatoDeCurso(j)) throw new Error('Este arquivo não é um curso do Professor de Xadrez.');
  if (j.versao > 3) throw new Error('Este curso foi feito para uma versão mais nova. Atualize o aplicativo.');
  const c = j.curso, ids = new Set<string>(); if (!ehTexto(c?.id) || !ehTexto(c.nome) || !Array.isArray(c.modulos)) throw new Error('O arquivo do curso está incompleto.');
  for (const m of c.modulos) { if (!ehTexto(m?.id) || !ehTexto(m.nome) || !Array.isArray(m.aulas)) throw new Error('O arquivo do curso está incompleto.');
    for (const a of m.aulas) {
      if (!ehTexto(a?.id) || !ehTexto(a.nome) || !Array.isArray(a.intro) || !a.intro.every(ehTexto) || !Array.isArray(a.posicoes) || !a.posicoes.length || ids.has(a.id)) throw new Error(`A aula “${a?.nome ?? '?'}” está com defeito no arquivo.`); ids.add(a.id);
      if (a.fonte && !/^https:\/\//.test(a.fonte.url)) delete a.fonte;
      a.posicoes.forEach((p: PosicaoAula, i: number) => {
        const defeito = () => new Error(`A posição ${i + 1} da aula “${a.nome}” está com defeito no arquivo.`);
        if (![p?.id, p?.nome, p?.fen, p?.ideia, p?.quadro].every(ehTexto) || !Array.isArray(p.lances) || !(p.casas ? Array.isArray(p.casas) && p.casas.length && p.casas.every((c) => /^[a-h][1-8]$/.test(c)) : p.lances.length) || validarFen(p.fen) || (p.objetivo !== undefined && p.objetivo !== 'v' && p.objetivo !== 'e')) throw defeito();
        try { const g = new Chess(p.fen); for (const u of p.lances) mover(g, u); if (p.chegada) { const h = new Chess(p.inicio); for (const u of p.chegada) mover(h, u); if (casas(h.fen()) !== casas(p.fen)) throw 0; } if (p.opcoes) conferirOpcoes(p); } catch { throw defeito(); }
      });
    } }
  return { id: PREFIXO + c.id, nome: c.nome, modulos: c.modulos };
}
/** Abre um arquivo escolhido pelo aluno: um curso ou uma cópia do progresso. Devolve a mensagem para a tela. */
export function abrirArquivo(texto: string): string {
  let j: any = null; try { j = JSON.parse(texto); } catch { /* a cópia dá a mensagem certa */ }
  if (!temFormatoDeCurso(j)) { const r = memoria.importar(texto); return r.novos + r.atualizados ? `Pronto: ${r.novos} itens novos e ${r.atualizados} atualizados.` : 'Este aparelho já estava em dia.'; }
  const c = lerCurso(j), tinha = cursos().some((x) => x.id === c.id); memoria.salvar('prefs', c as any); memoria.mudarPrefs({ cursoAberto: c.id });
  const n = c.modulos.reduce((s, m) => s + m.aulas.length, 0); return `${c.nome}: ${tinha ? 'atualizado' : 'pronto'}, com ${n} ${n === 1 ? 'aula' : 'aulas'}.`;
}
