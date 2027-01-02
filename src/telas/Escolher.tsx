import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { textoAula, type Grau, type PosicaoAula } from '../nucleo/aulas';
import { NOME_GRAU, avaliar, type Avaliado } from '../nucleo/escolha';
import { o as comArtigo, san, uciParaMove } from '../nucleo/notacao';
import { Fala, Icone, NomeAbertura, Sequencia, Tabuleiro, Tela, casa, motor, posicaoEm, seta, som } from './comum';

export interface Escolha { grau: Grau; dicas: number; ms: number }
interface Props { p: PosicaoAula; titulo: string; aoTerminar: (r: Escolha) => string | undefined; aoProxima: () => void; rotuloProxima: string; aoSair: () => void }
const ORDEM: Record<Grau, number> = { otimo: 0, bom: 1, fraco: 2 };
const TOM: Record<Grau, 'bom' | 'neutro' | 'alerta'> = { otimo: 'bom', bom: 'bom', fraco: 'alerta' };

/** Exercício de escolha: vale a melhor escolha, e cada lance (ótimo, bom ou fraco) tem a sua explicação. */
export function Escolher({ p, titulo, aoTerminar, aoProxima, rotuloProxima, aoSair }: Props) {
  const lado = new Chess(p.fen).turn(), nomeDe = (uci: string) => san(uciParaMove(new Chess(p.fen), uci).san);
  const [estado, setEstado] = useState<'joga' | 'conferindo' | 'avaliado' | 'fim'>('joga'), [dicas, setDicas] = useState(0), [chegada, setChegada] = useState<number | null>(null);
  const [feitos, setFeitos] = useState<Avaliado[]>([]), [pendente, setPendente] = useState(''), [sel, setSel] = useState(p.lances[0]), [passo, setPasso] = useState(1), [extra, setExtra] = useState<string>(), [mexeu, setMexeu] = useState(false);
  const t0 = useRef(Date.now()), vivo = useRef(true); useEffect(() => { vivo.current = true; return () => { vivo.current = false; motor.cancelar(); }; }, []);
  const ultimo = feitos[feitos.length - 1], primeiro = feitos[0];
  const lista: Avaliado[] = [...feitos.filter((f, i) => !p.opcoes!.some((x) => x.lance === f.lance) && feitos.findIndex((x) => x.lance === f.lance) === i), ...p.opcoes!.map((x) => ({ ...x, linha: x.linha ?? [x.lance] }))].sort((a, b) => ORDEM[a.grau] - ORDEM[b.grau]);

  /** Vale o primeiro lance escolhido. Procurar o ótimo depois não muda a nota, só ensina. */
  function terminar(todos: Avaliado[], mostrar: string) {
    const grau: Grau = todos[0]?.grau ?? 'fraco'; setExtra(aoTerminar({ grau: grau === 'otimo' && dicas > 1 ? 'bom' : grau, dicas, ms: Date.now() - t0.current }));
    setSel(mostrar); setPasso(1); setEstado('fim');
  }
  async function jogar(uci: string) {
    if (estado !== 'joga') return; som('lance'); setPendente(uci); setEstado('conferindo'); let a: Avaliado;
    try { a = await avaliar(motor, p, uci); } catch { if (vivo.current) { setPendente(''); setEstado('joga'); } return; }
    if (!vivo.current) return; const todos = [...feitos, a]; setFeitos(todos); setPendente(''); som(a.grau === 'fraco' ? 'errado' : 'certo');
    if (a.grau === 'otimo' || (p.estilo && a.grau === 'bom')) terminar(todos, uci); else { setPasso(1); setEstado('avaliado'); }
  }
  const principal = p.lances[0], peca = new Chess(p.fen).get(principal.slice(0, 2) as any)!.type, dica = dicas === 1 ? textoAula(p.ideia) : dicas > 1 ? `${textoAula(p.ideia)}\nO lance ótimo é com ${comArtigo(peca)} de ${principal.slice(0, 2)}.` : '';
  const inicio = p.inicio ?? new Chess().fen(), atual = estado === 'fim' ? lista.find((x) => x.lance === sel)! : ultimo;
  const vista = chegada !== null ? posicaoEm(inicio, p.chegada!, chegada) : pendente ? posicaoEm(p.fen, [pendente], 1) : estado === 'avaliado' || estado === 'fim' ? posicaoEm(p.fen, atual.linha, passo) : { fen: p.fen, ultimo: p.chegada?.[p.chegada.length - 1] };
  const formas = chegada !== null || pendente ? [] : (estado === 'fim' || estado === 'avaliado') ? (passo < atual.linha.length ? [seta(atual.linha[passo], passo ? 'blue' : atual.grau === 'fraco' ? 'red' : 'green')] : []) : dicas > 1 ? [casa(principal.slice(0, 2))] : [];
  const quadro = textoAula(p.quadro), texto = atual ? textoAula(atual.texto) : '', verRota = p.chegada && p.chegada.length > 0;
  const tituloFim = p.estilo ? 'Escolha de estilo' : !primeiro ? 'A melhor escolha' : primeiro.grau === 'otimo' ? 'Ótimo lance!' : ultimo.grau === 'otimo' ? 'Agora sim, o lance ótimo!' : 'Compare os lances';
  return <Tela topo={<h1 className="titulo-tab">{titulo}</h1>} tabuleiro={<Tabuleiro fen={vista.fen} ultimo={vista.ultimo} lado={lado} jogavel={estado === 'joga' && chegada === null} aoJogar={jogar} formas={formas} />}>
    <NomeAbertura nome={p.abertura ?? p.tema} rotulo={p.abertura ? 'Abertura' : 'Tema'} />
    {chegada !== null && <Fala titulo="Como se chegou aqui"><Sequencia fen={inicio} ucis={p.chegada!} passo={chegada} aoMudar={setChegada} nome="Lances até a posição" /><div className="pilha"><button className="principal" onClick={() => setChegada(null)}>Voltar ao exercício</button></div></Fala>}
    {chegada === null && (estado === 'joga' || estado === 'conferindo') && <Fala titulo={estado === 'conferindo' ? 'Conferindo o lance…' : `${lado === 'w' ? 'Brancas' : 'Pretas'} jogam${p.objetivo === 'v' ? ' e ganham' : p.objetivo === 'e' ? ' e empatam' : ''}`} texto={[textoAula(p.pergunta ?? 'Qual é a melhor escolha? Pode haver mais de um lance bom.'), dica].filter(Boolean).join('\n')}>
      <div className="pilha"><button disabled={estado !== 'joga' || dicas > 1} onClick={() => setDicas(dicas + 1)}><Icone n="dica" /> {dicas > 1 ? 'Não há mais dicas' : dicas ? 'Mais uma dica' : 'Dica'}</button>{verRota && <button disabled={estado !== 'joga'} onClick={() => setChegada(p.chegada!.length)}>Ver como se chegou aqui</button>}<button className="simples" disabled={estado !== 'joga'} onClick={() => terminar(feitos, principal)}>{p.estilo ? 'Ver os caminhos' : 'Não sei, mostrar resposta'}</button></div></Fala>}
    {estado === 'avaliado' && <Fala tom={TOM[ultimo.grau]} titulo={ultimo.grau === 'bom' ? `${nomeDe(ultimo.lance)} é um bom lance` : `${nomeDe(ultimo.lance)} é um lance fraco`} texto={[texto, ultimo.grau === 'bom' ? 'Há uma escolha que cumpre melhor a ideia da posição.' : ''].filter(Boolean).join('\n')}>
      <div className="pilha"><button className="principal" onClick={() => setEstado('joga')}><Icone n="desfazer" /> {ultimo.grau === 'bom' ? 'Procurar o lance ótimo' : 'Tentar outro lance'}</button><button onClick={() => terminar(feitos, principal)}>Comparar os lances</button></div>
      {ultimo.linha.length > 1 && <Sequencia fen={p.fen} ucis={ultimo.linha} passo={passo} aoMudar={setPasso} nome="O que pode acontecer" />}</Fala>}
    {estado === 'fim' && <Fala tom={!p.estilo && primeiro?.grau !== 'otimo' ? 'neutro' : 'bom'} titulo={tituloFim} texto={texto} voz={mexeu ? texto : [tituloFim, texto, quadro].join('. ')}
      antes={<div className="opcoes graus" role="group" aria-label="Lances desta posição">{lista.map((x) => <button key={x.lance} className={x.grau} aria-pressed={sel === x.lance} onClick={() => { setMexeu(true); setSel(x.lance); setPasso(1); }}><strong>{nomeDe(x.lance)}</strong><small>{NOME_GRAU[x.grau]}{primeiro?.lance === x.lance ? ', o seu' : ''}</small></button>)}</div>}>
      {atual.linha.length > 1 && <Sequencia fen={p.fen} ucis={atual.linha} passo={passo} aoMudar={setPasso} nome="Como pode continuar" />}
      <div className="ideia"><h3>A ideia da posição</h3>{quadro.split('\n').map((x, i) => <p key={i}>{x}</p>)}{extra && <p><strong>{extra}</strong></p>}</div>
      <div className="pilha"><button className="principal" autoFocus onClick={aoProxima}>{rotuloProxima} <Icone n="dir" /></button></div></Fala>}
    <div className="linha rodape"><button className="simples" onClick={aoSair}>Sair</button></div>
  </Tela>;
}
