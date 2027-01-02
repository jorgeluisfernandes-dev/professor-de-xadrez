import { useState } from 'react';
import { agendar, memoria, novoId, quando, type Cartao, type Nota4 } from '../nucleo/memoria';
import { MAX_REVISOES, NOME_TEMA, cartoesVencidos } from '../nucleo/curso';
import { san } from '../nucleo/notacao';
import { Chess } from 'chess.js';
import { notaDoGrau, posicaoAtual } from '../nucleo/escolha';
import { Escolher, type Escolha } from './Escolher';
import { Marcar } from './Marcar';
import { Resolver, type Resultado } from './Resolver';
import { Confirmar, Miniatura, useMemoria } from './comum';

export function registrarRevisao(c: Cartao, r: Resultado): string {
  const nota: Nota4 = !r.ok ? 'errei' : r.dicas ? 'dificil' : r.ms < 8000 ? 'facil' : 'bom'; const srs = agendar(c.srs, nota);
  memoria.salvar('cartoes', { ...c, srs }); memoria.salvar('tentativas', { id: novoId(), tipo: 'revisao', ref: c.id, tema: c.tema, ok: r.ok, ms: r.ms, dicas: r.dicas });
  return `Esta posição volta ${quando(srs)}.`;
}
/** Posição de abertura: ótimo afasta a próxima revisão, bom afasta pouco, fraco traz de volta amanhã. */
export function registrarEscolha(c: Cartao, r: Escolha): string {
  const srs = agendar(c.srs, notaDoGrau(r.grau, r.dicas, r.ms)); memoria.salvar('cartoes', { ...c, srs });
  memoria.salvar('tentativas', { id: novoId(), tipo: 'revisao', ref: c.id, tema: c.tema, ok: r.grau !== 'fraco', ms: r.ms, dicas: r.dicas, grau: r.grau }); return `Esta posição volta ${quando(srs)}.`;
}
export function Revisar({ direto, ir }: { direto: boolean; ir: (t: string) => void }) {
  const m = useMemoria(); const [fila, setFila] = useState<Cartao[] | null>(() => { const v = cartoesVencidos().slice(0, MAX_REVISOES); return direto && v.length ? v : null; }); const [i, setI] = useState(0);
  const [avulso, setAvulso] = useState<Cartao | null>(null); const [filtro, setFiltro] = useState('todos'); const [limite, setLimite] = useState(12);
  const vencidos = cartoesVencidos(), todos = m.todos('cartoes').sort((a, b) => b.criado - a.criado);
  if (avulso) return <Exercicio key={avulso.id} c={avulso} titulo="Banco de Capivaradas" rotulo="Voltar ao banco" registrar={false} aoProxima={() => setAvulso(null)} aoSair={() => setAvulso(null)} />;
  if (fila && i < fila.length) return <Exercicio key={fila[i].id} c={fila[i]} titulo={`Revisão ${i + 1} de ${fila.length}`} rotulo={i + 1 < fila.length ? 'Próxima posição' : 'Concluir revisão'} registrar aoProxima={() => setI(i + 1)} aoSair={() => { setFila(null); setI(0); }} />;
  if (fila) return <div className="pagina estreita"><h1>Revisão concluída</h1><p>Você reviu {fila.length} {fila.length === 1 ? 'posição' : 'posições'}. {vencidos.length ? `Ainda há ${vencidos.length} para hoje.` : 'Nada mais vence hoje.'}</p><div className="pilha">{vencidos.length > 0 && <button className="principal" onClick={() => { setFila(vencidos.slice(0, MAX_REVISOES)); setI(0); }}>Continuar revisando</button>}<button onClick={() => ir('hoje')}>Voltar para hoje</button><button className="simples" onClick={() => { setFila(null); setI(0); }}>Ver o banco</button></div></div>;
  const temas = [...new Set(todos.map((c) => c.tema))]; const lista = todos.filter((c) => filtro === 'todos' || c.tema === filtro);
  return <div className="pagina"><h1>Banco de Capivaradas</h1>
    {!todos.length ? <div className="vazio"><p>Aqui ficam os seus erros graves e os exercícios que você não acertou. Cada um volta para revisão até você dominar a posição.</p><button className="principal" onClick={() => ir('jogar')}>Jogar uma partida</button></div> : <>
      <p>{todos.length} {todos.length === 1 ? 'posição guardada' : 'posições guardadas'}, {vencidos.length} para rever hoje.</p>
      {vencidos.length > 0 && <button className="principal grande" onClick={() => { setFila(vencidos.slice(0, MAX_REVISOES)); setI(0); }}>Rever agora ({Math.min(vencidos.length, MAX_REVISOES)})</button>}
      <label className="campo">Mostrar<select value={filtro} onChange={(e) => { setFiltro(e.target.value); setLimite(12); }}><option value="todos">Todos os temas</option>{temas.map((t) => <option key={t} value={t}>{NOME_TEMA[t] ?? t}</option>)}</select></label>
      <div className="grade">{lista.slice(0, limite).map((c) => { const g = new Chess(c.fen); return <article key={c.id} className="cartao"><Miniatura fen={c.fen} lado={g.turn()} /><h3>{c.escolha?.abertura ?? c.escolha?.tema ?? NOME_TEMA[c.tema] ?? c.tema}</h3>
        <p>{c.jogado ? <>Você jogou <strong>{san(new Chess(c.fen).move(c.jogado).san)}</strong>. </> : c.escolha?.casas ? 'Falta marcar todas as casas. ' : c.escolha ? 'Falta achar o lance ótimo. ' : 'Exercício que você não acertou. '}{c.vezes > 1 && `Aconteceu ${c.vezes} vezes. `}Volta {quando(c.srs)}.</p>
        <div className="linha"><button onClick={() => setAvulso(c)}>Treinar</button><Confirmar className="simples" rotulo="Remover" pergunta="Remover do banco?" sim="Remover" aoConfirmar={() => m.remover('cartoes', c.id)} /></div></article>; })}</div>
      {lista.length > limite && <button onClick={() => setLimite(limite + 12)}>Mostrar mais</button>}</>}
  </div>;
}
function Exercicio({ c, titulo, rotulo, registrar, aoProxima, aoSair }: { c: Cartao; titulo: string; rotulo: string; registrar: boolean; aoProxima: () => void; aoSair: () => void }) {
  const p = c.escolha && posicaoAtual(c.id, c.escolha), Tela = p?.casas ? Marcar : Escolher;
  if (p) return <Tela p={p} titulo={titulo} rotuloProxima={rotulo} aoProxima={aoProxima} aoSair={aoSair} aoTerminar={(r) => (registrar ? registrarEscolha(c, r) : undefined)} />;
  return <Resolver titulo={titulo} fen={c.fen} lances={c.solucao ?? [c.melhor]} alunoComeca cartao={c} rotuloProxima={rotulo} aoProxima={aoProxima} aoSair={aoSair} aoTerminar={(r) => (registrar ? registrarRevisao(c, r) : undefined)} />;
}
