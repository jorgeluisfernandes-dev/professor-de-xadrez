import { memoria, novoSrs, agendar, type Cartao } from './memoria';
import { chave } from './posicao';
import type { Julgamento } from './julgar';
import type { Exercicio } from './curso';

export const amanha = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(5, 0, 0, 0); return d; };
/** Guarda o erro no Banco de Capivaradas. A mesma posição nunca entra duas vezes: ela volta para revisão. */
export function guardarErro(j: Julgamento, origem: string): Cartao | null {
  if (!j.explicacao) return null;
  const id = 'c:' + chave(j.fen); const velho = memoria.um('cartoes', id);
  const c: Omit<Cartao, 'em'> = {
    id, tipo: 'capivarada', fen: j.fen, jogado: j.jogado, melhor: j.melhor.uci, pv: j.melhor.pv.slice(0, 9), refutacao: j.feito.pv.slice(0, 9), aceitos: j.aceitos,
    problema: j.explicacao.problema, explicacao: j.explicacao.melhor, tema: j.explicacao.tema, classe: j.classe, queda: Math.round(j.queda), origem,
    criado: velho?.criado ?? Date.now(), vezes: (velho?.vezes ?? 0) + 1, srs: { ...(velho && velho.srs.reps ? agendar(velho.srs, 'errei') : novoSrs()), due: amanha() },
  };
  memoria.salvar('cartoes', c); return c as Cartao;
}
export function guardarExercicio(e: Pick<Exercicio, 'id'>, fenAluno: string, solucao: string[], tema: string, explicacao: string) {
  const id = 'e:' + e.id, velho = memoria.um('cartoes', id);
  memoria.salvar('cartoes', { id, tipo: 'exercicio', fen: fenAluno, melhor: solucao[0], pv: solucao, solucao, refutacao: [], aceitos: [], problema: '', explicacao, tema, criado: velho?.criado ?? Date.now(), vezes: (velho?.vezes ?? 0) + 1, srs: { ...(velho?.srs.reps ? agendar(velho.srs, 'errei') : novoSrs()), due: amanha() } });
}
export const valeGuardar = (j: Julgamento) => j.classe === 'erro' || j.classe === 'capivarada' || (j.matePerdido && j.melhor.mate !== null && j.melhor.mate <= 2);
