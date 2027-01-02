import { useState, type ReactNode } from 'react';
import { guardarEscolha, pontoFraco, refDe, serieDoPonto, situacao, type Passo } from '../nucleo/escolha';
import { abrirArquivo, textoAula, type Aula as TAula, type Curso } from '../nucleo/aulas';
import { guardarExercicio } from '../nucleo/cartoes';
import { memoria, novoId } from '../nucleo/memoria';
import { Escolher } from './Escolher';
import { Marcar } from './Marcar';
import { Resolver } from './Resolver';
import { Confirmar, Fala, Miniatura, useMemoria } from './comum';
import { FORCA_MAXIMA } from '../nucleo/adversario';
import type { Pedido } from './Jogar';

/** Botão que abre um arquivo de curso ou uma cópia do progresso. Sem filtro de tipo: no Android, o filtro às vezes impede de escolher o arquivo. */
export function AbrirArquivo({ rotulo, aoAbrir, className = '' }: { rotulo: string; aoAbrir: (msg: string) => void; className?: string }) {
  return <label className={`botao ${className}`}>{rotulo}<input type="file" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { aoAbrir(abrirArquivo(await f.text())); } catch (x) { aoAbrir((x as Error).message); } }} /></label>;
}
/** Módulo escolhido por último em cada curso, enquanto o aplicativo está aberto. */
const moduloAberto = new Map<string, string>();
export function PaginaCurso({ curso, topo, msg, aoMsg, aoAbrir, aoSerie }: { curso: Curso; topo: ReactNode; msg: string; aoMsg: (m: string) => void; aoAbrir: (a: TAula) => void; aoSerie: (nome: string, s: Passo[]) => void }) {
  const [id, setId] = useState(moduloAberto.get(curso.id)), atual = curso.modulos.find((x) => x.id === id) ?? curso.modulos[0];
  return <div className="pagina">{topo}{msg && <p className="aviso" role="status">{msg}</p>}
    {curso.modulos.length > 1 && <div className="opcoes" role="group" aria-label="Módulos">{curso.modulos.map((x) => <button key={x.id} aria-pressed={x === atual} onClick={() => { moduloAberto.set(curso.id, x.id); setId(x.id); }}>{x.nome}</button>)}</div>}
    {atual && [atual].map((mod) => <section key={mod.id} className="modulo"><h2>{mod.nome}</h2><PontoFraco mod={mod} aoSerie={aoSerie} /><div className="grade larga">{mod.aulas.map((a, i) => { const s = situacao(a), b = s.filter((x) => x === 'boa').length, n = s.filter((x) => x === 'feita').length + b, t = a.posicoes.length; return <article key={a.id} className="cartao"><h3>{i + 1}. {a.nome}</h3><p>{a.resumo}</p><span className="barra"><i style={{ width: `${(n / t) * 100}%` }} /></span><small>{n} de {t} resolvidas{b > 0 && `, ${b} com lance bom`}</small><button className={n < t ? 'principal' : ''} onClick={() => aoAbrir(a)}>{n === t ? 'Rever a aula' : s.some((x) => x !== 'nova') ? 'Continuar' : 'Abrir a aula'}</button></article>; })}</div></section>)}
    <h2>Arquivo do curso</h2><p>Este curso está só neste aparelho. Quando houver aulas novas, abra o arquivo novo aqui: o que você já resolveu continua marcado.</p>
    <div className="linha"><AbrirArquivo rotulo="Abrir arquivo novo" aoAbrir={aoMsg} /><Confirmar className="simples" rotulo="Remover o curso" pergunta="Remover este curso deste aparelho?" sim="Remover" aoConfirmar={() => { memoria.remover('prefs', curso.id); memoria.mudarPrefs({ cursoAberto: '' }); }} /></div></div>;
}
/** Mostra o princípio que mais pede ajuda agora e monta um treino só dele. */
function PontoFraco({ mod, aoSerie }: { mod: Curso['modulos'][number]; aoSerie: (nome: string, s: Passo[]) => void }) {
  const f = pontoFraco(mod); if (!f) return null;
  return <div className="cartao destaque"><h3>Para reforçar agora: {f.ponto.toLowerCase()}</h3><p>{f.dificeis} de {f.vistas} posições deste assunto ainda não saíram com o lance ótimo.</p><button onClick={() => aoSerie(f.ponto, serieDoPonto(mod, f.ponto))}>Treinar este ponto</button></div>;
}
/** Um exercício da aula: de escolha, quando a posição tem lances com grau, ou de sequência. Guarda o resultado e o que precisa voltar na revisão. */
function Exercicio({ aula, p, titulo, rotuloProxima, aoProxima, aoSair }: Passo & { titulo: string; rotuloProxima: string; aoProxima: () => void; aoSair: () => void }) {
  const m = useMemoria(), ref = refDe(aula, p.id), base = { id: novoId(), tipo: 'aula' as const, ref, tema: 'aula' };
  const Tela = p.casas ? Marcar : Escolher;
  if (p.opcoes || p.casas) return <Tela key={ref} p={p} titulo={titulo} rotuloProxima={rotuloProxima} aoProxima={aoProxima} aoSair={aoSair}
    aoTerminar={({ grau, ms, dicas }) => { m.salvar('tentativas', { ...base, ok: !!p.estilo || grau !== 'fraco', ms, dicas, grau: p.estilo ? 'otimo' : grau }); return guardarEscolha(p, ref, grau); }} />;
  const explicacao = [p.quadro, p.recusa].filter(Boolean).map((x) => textoAula(x!)).join('\n');
  return <Resolver key={ref} titulo={titulo} subtitulo={p.pergunta ? textoAula(p.pergunta) : aula.chamada} abertura={p.abertura} fen={p.fen} lances={p.lances} alunoComeca ideia={textoAula(p.ideia)} explicacao={explicacao}
    aoTerminar={(r) => { m.salvar('tentativas', { ...base, ok: r.ok, ms: r.ms, dicas: r.dicas }); if (!r.ok) guardarExercicio({ id: `aula:${ref}` }, r.fenAluno, r.solucao, 'aula', explicacao); return r.ok ? undefined : 'Esta posição entrou na sua revisão e volta amanhã.'; }}
    rotuloProxima={rotuloProxima} aoProxima={aoProxima} aoSair={aoSair} />;
}
/** Treino misturado de um princípio, com posições de várias aulas. */
export function Serie({ nome, passos, aoSair }: { nome: string; passos: Passo[]; aoSair: () => void }) {
  const [i, setI] = useState(0), x = passos[i], n = passos.length;
  if (!x) return <div className="pagina estreita"><h1>Treino concluído</h1><p>Você reviu {n} posições sobre {nome.toLowerCase()}. O que não saiu com o lance ótimo volta na revisão.</p><button className="principal" onClick={aoSair}>Voltar ao curso</button></div>;
  return <Exercicio key={i} {...x} titulo={`${nome}, ${i + 1} de ${n}`} rotuloProxima={i + 1 < n ? 'Próxima posição' : 'Concluir o treino'} aoProxima={() => { setI(i + 1); window.scrollTo(0, 0); }} aoSair={aoSair} />;
}
export function Aula({ aula, aoSair, jogarPosicao }: { aula: TAula; aoSair: () => void; jogarPosicao: (p: Pedido) => void }) {
  useMemoria(); const [i, setI] = useState<number | null>(null); const sit = situacao(aula), total = aula.posicoes.length;
  const boas = sit.filter((s) => s === 'boa').length, feitas = sit.filter((s) => s === 'feita').length + boas; const nova = sit.indexOf('nova'), proxima = nova >= 0 ? nova : sit.indexOf('tentada'); const abrir = (k: number | null) => { setI(k); window.scrollTo(0, 0); };
  if (i !== null) {
    return <Exercicio key={i} aula={aula} p={aula.posicoes[i]} titulo={`${aula.nome.split(':')[0]}, ${i + 1} de ${total}`} rotuloProxima={i + 1 < total ? 'Próxima posição' : 'Concluir a aula'} aoProxima={() => abrir(i + 1 < total ? i + 1 : null)} aoSair={() => abrir(null)} />;
  }
  const vencidas = new Set(memoria.todos('tentativas').filter((t) => t.tipo === 'final' && t.ok).map((t) => t.ref));
  return <div className="pagina"><h1>{aula.nome}</h1><Fala texto={aula.intro.map(textoAula).join('\n')} />
    <p><strong>{feitas} de {total}</strong> resolvidas{boas > 0 && `, ${boas} com lance bom`}.{feitas === total && ' Aula completa, parabéns!'}</p>
    <div className="linha"><button className="principal grande" onClick={() => abrir(proxima < 0 ? 0 : proxima)}>{proxima < 0 ? 'Fazer de novo' : nova < 0 ? 'Refazer as que faltam' : feitas || sit.includes('tentada') ? 'Continuar' : 'Começar'}</button><button className="simples" onClick={aoSair}>Voltar ao curso</button></div>
    <div className="grade">{aula.posicoes.map((p, k) => { const cor = p.fen.split(' ')[1] as 'w' | 'b'; return <article key={p.id} className="cartao"><Miniatura fen={p.fen} lado={cor} /><h3>{k + 1}. {p.abertura ?? (sit[k] === 'nova' ? 'Posição nova' : p.nome)}</h3>{p.abertura && sit[k] !== 'nova' && <p>{p.nome}</p>}<p>{p.casas ? 'Marcar casas. ' : cor === 'w' ? 'Brancas jogam' : 'Pretas jogam'}{!p.casas && (p.objetivo === 'v' ? ' e ganham. ' : p.objetivo === 'e' ? ' e empatam. ' : '. ')}{vencidas.has(refDe(aula, p.id)) && <><span className="etq melhor">Feita contra o computador</span>{' '}</>}{sit[k] === 'feita' ? <span className="etq">{p.opcoes && !p.estilo ? 'Lance ótimo' : 'Resolvida'}</span> : sit[k] === 'boa' ? <span className="etq">{p.casas ? 'Quase tudo' : 'Lance bom'}</span> : sit[k] === 'tentada' && <span className="etq erro">Na revisão</span>}</p>
      <div className="linha"><button onClick={() => abrir(k)}>{sit[k] === 'nova' ? 'Resolver' : 'Refazer'}</button>{sit[k] !== 'nova' && <button className="simples" onClick={() => jogarPosicao({ fen: p.fen, cor, titulo: `${k + 1}. ${p.nome}`, ...(p.objetivo ? { nivel: FORCA_MAXIMA, final: { id: refDe(aula, p.id), objetivo: p.objetivo, dica: `${p.objetivo === 'v' ? 'Objetivo: vencer.' : 'Objetivo: empatar.'} ${textoAula(p.ideia)}` } } : { nivel: memoria.prefs.nivelAdversario }) })}>Jogar contra o computador</button>}</div></article>; })}</div>
    {aula.fonte && <p className="nota">Posições de “{aula.fonte.nome}”, de {aula.fonte.autor}: <a href={aula.fonte.url} target="_blank" rel="noopener noreferrer">ver o estudo original</a>. As explicações são deste aplicativo.</p>}</div>;
}
