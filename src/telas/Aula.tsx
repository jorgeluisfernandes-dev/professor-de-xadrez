import { useState, type ReactNode } from 'react';
import { abrirArquivo, textoAula, type Aula as TAula, type Curso } from '../nucleo/aulas';
import { guardarExercicio } from '../nucleo/cartoes';
import { memoria, novoId } from '../nucleo/memoria';
import { Resolver } from './Resolver';
import { Confirmar, Fala, Miniatura, useMemoria } from './comum';
import type { Pedido } from './Jogar';

const refDe = (a: TAula, id: string) => `${a.id}:${id}`;
/** Situação de cada posição: resolvida, tentada (voltou para a revisão) ou nova. */
function situacao(a: TAula) {
  const t = memoria.todos('tentativas').filter((x) => x.tipo === 'aula');
  return a.posicoes.map((p) => { const meus = t.filter((x) => x.ref === refDe(a, p.id)); return meus.some((x) => x.ok) ? 'feita' as const : meus.length ? 'tentada' as const : 'nova' as const; });
}
/** Botão que abre um arquivo de curso ou uma cópia do progresso. Sem filtro de tipo: no Android, o filtro às vezes impede de escolher o arquivo. */
export function AbrirArquivo({ rotulo, aoAbrir, className = '' }: { rotulo: string; aoAbrir: (msg: string) => void; className?: string }) {
  return <label className={`botao ${className}`}>{rotulo}<input type="file" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { aoAbrir(abrirArquivo(await f.text())); } catch (x) { aoAbrir((x as Error).message); } }} /></label>;
}
export function PaginaCurso({ curso, topo, msg, aoMsg, aoAbrir }: { curso: Curso; topo: ReactNode; msg: string; aoMsg: (m: string) => void; aoAbrir: (a: TAula) => void }) {
  return <div className="pagina">{topo}{msg && <p className="aviso" role="status">{msg}</p>}
    {curso.modulos.map((mod) => <section key={mod.id} className="modulo"><h2>{mod.nome}</h2><div className="grade larga">{mod.aulas.map((a, i) => { const s = situacao(a), n = s.filter((x) => x === 'feita').length, t = a.posicoes.length; return <article key={a.id} className="cartao"><h3>{i + 1}. {a.nome}</h3><p>{a.resumo}</p><span className="barra"><i style={{ width: `${(n / t) * 100}%` }} /></span><small>{n} de {t} resolvidas</small><button className={n < t ? 'principal' : ''} onClick={() => aoAbrir(a)}>{n === t ? 'Rever a aula' : s.some((x) => x !== 'nova') ? 'Continuar' : 'Abrir a aula'}</button></article>; })}</div></section>)}
    <h2>Arquivo do curso</h2><p>Este curso está só neste aparelho. Quando houver aulas novas, abra o arquivo novo aqui: o que você já resolveu continua marcado.</p>
    <div className="linha"><AbrirArquivo rotulo="Abrir arquivo novo" aoAbrir={aoMsg} /><Confirmar className="simples" rotulo="Remover o curso" pergunta="Remover este curso deste aparelho?" sim="Remover" aoConfirmar={() => { memoria.remover('prefs', curso.id); memoria.mudarPrefs({ cursoAberto: '' }); }} /></div></div>;
}
export function Aula({ aula, aoSair, jogarPosicao }: { aula: TAula; aoSair: () => void; jogarPosicao: (p: Pedido) => void }) {
  const m = useMemoria(); const [i, setI] = useState<number | null>(null); const sit = situacao(aula), total = aula.posicoes.length;
  const feitas = sit.filter((s) => s === 'feita').length; const nova = sit.indexOf('nova'), proxima = nova >= 0 ? nova : sit.indexOf('tentada'); const abrir = (k: number | null) => { setI(k); window.scrollTo(0, 0); };
  if (i !== null) {
    const p = aula.posicoes[i], explicacao = [p.quadro, p.recusa].filter(Boolean).map((x) => textoAula(x!)).join('\n');
    return <Resolver key={p.id} titulo={`${aula.nome.split(':')[0]}, ${i + 1} de ${total}`} subtitulo={aula.chamada} fen={p.fen} lances={p.lances} alunoComeca ideia={textoAula(p.ideia)} explicacao={explicacao}
      aoTerminar={(r) => { m.salvar('tentativas', { id: novoId(), tipo: 'aula', ref: refDe(aula, p.id), tema: 'aula', ok: r.ok, ms: r.ms, dicas: r.dicas }); if (!r.ok) guardarExercicio({ id: `aula:${refDe(aula, p.id)}` }, r.fenAluno, r.solucao, 'aula', explicacao); return r.ok ? undefined : 'Esta posição entrou na sua revisão e volta amanhã.'; }}
      rotuloProxima={i + 1 < total ? 'Próxima posição' : 'Concluir a aula'} aoProxima={() => abrir(i + 1 < total ? i + 1 : null)} aoSair={() => abrir(null)} />;
  }
  return <div className="pagina"><h1>{aula.nome}</h1><Fala texto={aula.intro.map(textoAula).join('\n')} />
    <p><strong>{feitas} de {total}</strong> resolvidas.{feitas === total && ' Aula completa, parabéns!'}</p>
    <div className="linha"><button className="principal grande" onClick={() => abrir(proxima < 0 ? 0 : proxima)}>{proxima < 0 ? 'Fazer de novo' : nova < 0 ? 'Refazer as que faltam' : feitas || sit.includes('tentada') ? 'Continuar' : 'Começar'}</button><button className="simples" onClick={aoSair}>Voltar ao curso</button></div>
    <div className="grade">{aula.posicoes.map((p, k) => { const cor = p.fen.split(' ')[1] as 'w' | 'b'; return <article key={p.id} className="cartao"><Miniatura fen={p.fen} lado={cor} /><h3>{k + 1}. {sit[k] === 'nova' ? 'Posição nova' : p.nome}</h3><p>{cor === 'w' ? 'Brancas' : 'Pretas'} jogam. {sit[k] === 'feita' ? <span className="etq">Resolvida</span> : sit[k] === 'tentada' && <span className="etq erro">Na revisão</span>}</p>
      <div className="linha"><button onClick={() => abrir(k)}>{sit[k] === 'nova' ? 'Resolver' : 'Refazer'}</button>{sit[k] !== 'nova' && <button className="simples" onClick={() => jogarPosicao({ fen: p.fen, cor, nivel: memoria.prefs.nivelAdversario, titulo: `${k + 1}. ${p.nome}` })}>Jogar contra o computador</button>}</div></article>; })}</div>
    {aula.fonte && <p className="nota">Posições de “{aula.fonte.nome}”, de {aula.fonte.autor}: <a href={aula.fonte.url} target="_blank" rel="noopener noreferrer">ver o estudo original</a>. As explicações são deste aplicativo.</p>}</div>;
}
