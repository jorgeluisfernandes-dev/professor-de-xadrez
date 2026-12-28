import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { lanceAdversario, NIVEL_MAX, NIVEL_MIN, proximoNivel } from '../nucleo/adversario';
import { chance, precisao, type Nota } from '../nucleo/avaliacao';
import { analisarPosicao, julgar, type Julgamento } from '../nucleo/julgar';
import { guardarErro, valeGuardar } from '../nucleo/cartoes';
import { memoria, novoId, type LanceSalvo, type Partida } from '../nucleo/memoria';
import { san } from '../nucleo/notacao';
import { dicasPara, resumoChance } from '../nucleo/professor';
import { Cancelado, type Linha } from '../nucleo/motor';
import { registrarFinal } from './Treinar';
import { Confirmar, Fala, Icone, Regua, Sequencia, Tabuleiro, Tela, casa, motor, paraBrancas, posicaoEm, seta, som, useMemoria } from './comum';

export interface Pedido { fen?: string; cor?: 'w' | 'b'; nivel?: number; titulo?: string; final?: { id: string; objetivo: 'v' | 'e'; dica: string } }
type Fase = 'aluno' | 'avaliando' | 'interrompido' | 'adversario' | 'fim';
const NOME_CLASSE = { capivarada: 'Capivarada', erro: 'Erro', imprecisao: 'Imprecisão', bom: 'Bom', melhor: 'Ótimo' };

export function Jogar({ pedido, limparPedido, ir }: { pedido: Pedido | null; limparPedido: () => void; ir: (t: string, x?: string) => void }) {
  const m = useMemoria(); const [aberta, setAberta] = useState<Partida | null>(null);
  const pendente = m.todos('partidas').filter((p) => p.origem === 'app' && p.resultado === '*').sort((a, b) => b.em - a.em)[0];
  useEffect(() => { if (pedido) { setAberta(nova(pedido.cor ?? 'w', pedido.nivel ?? NIVEL_MAX, false, pedido.fen, pedido.titulo)); } }, [pedido]);
  if (aberta) return <Partida1 key={aberta.id} inicial={aberta} final={pedido?.final} aoSair={() => { setAberta(null); limparPedido(); }} aoRepetir={(c) => setAberta(pedido ? nova(aberta.cor, aberta.nivel, false, pedido.fen, pedido.titulo) : nova(c, m.prefs.nivelAdversario, m.prefs.adaptavel))} ir={ir} />;
  return <Preparar pendente={pendente} aoContinuar={setAberta} aoComecar={(c) => setAberta(nova(c, m.prefs.nivelAdversario, m.prefs.adaptavel))} />;
}
const nova = (cor: 'w' | 'b', nivel: number, adaptavel: boolean, fen?: string, titulo?: string): Partida => ({ id: novoId(), em: Date.now(), inicio: Date.now(), cor, nivel, adaptavel, fenInicial: fen ?? new Chess().fen(), lances: [], resultado: '*', origem: 'app', titulo });

function Preparar({ pendente, aoContinuar, aoComecar }: { pendente?: Partida; aoContinuar: (p: Partida) => void; aoComecar: (c: 'w' | 'b') => void }) {
  const m = useMemoria(), p = m.prefs;
  return <div className="pagina estreita"><h1>Jogar contra o computador</h1>
    {pendente && <div className="cartao destaque"><p>Há uma partida em andamento, no lance {Math.floor(pendente.lances.length / 2) + 1}.</p><button className="principal" onClick={() => aoContinuar(pendente)}>Continuar partida</button></div>}
    <fieldset><legend>Suas peças</legend><div className="opcoes">{([['w', 'Brancas'], ['b', 'Pretas'], ['sorteio', 'Sortear']] as const).map(([v, t]) => <button key={v} aria-pressed={p.corPreferida === v} onClick={() => m.mudarPrefs({ corPreferida: v })}>{t}</button>)}</div></fieldset>
    <fieldset><legend>Força do adversário</legend><div className="opcoes"><button aria-pressed={p.adaptavel} onClick={() => m.mudarPrefs({ adaptavel: true })}>Acompanha você</button><button aria-pressed={!p.adaptavel} onClick={() => m.mudarPrefs({ adaptavel: false })}>Fixa</button></div>
      <p>{p.adaptavel ? <>Agora em <strong>{p.nivelAdversario}</strong>. Sobe quando você vence e desce quando você perde.</> : <>Fica sempre em <strong>{p.nivelAdversario}</strong>.</>}</p>
      <label className="faixa"><span>Ajustar</span><input type="range" min={NIVEL_MIN} max={NIVEL_MAX} step={50} value={p.nivelAdversario} onChange={(e) => m.mudarPrefs({ nivelAdversario: +e.target.value })} aria-label="Força do adversário" /></label><p className="nota">Os números são aproximados. Use-os para comparar, não como rating oficial.</p></fieldset>
    <fieldset><legend>Quando o professor interrompe</legend><div className="opcoes">{([['erros', 'Erros e capivaradas'], ['capivaradas', 'Só capivaradas'], ['nunca', 'Só no fim']] as const).map(([v, t]) => <button key={v} aria-pressed={p.interromper === v} onClick={() => m.mudarPrefs({ interromper: v })}>{t}</button>)}</div></fieldset>
    <fieldset><legend>Barra de avaliação</legend><div className="opcoes"><button aria-pressed={p.barra} onClick={() => m.mudarPrefs({ barra: true })}>Mostrar</button><button aria-pressed={!p.barra} onClick={() => m.mudarPrefs({ barra: false })}>Esconder</button></div><p className="nota">Mostra, ao lado do tabuleiro, quem está melhor, e diz se o seu lance foi bom.</p></fieldset>
    <button className="principal grande" onClick={() => aoComecar(p.corPreferida === 'sorteio' ? (Math.random() < 0.5 ? 'w' : 'b') : p.corPreferida)}>Começar partida</button></div>;
}

function Partida1({ inicial, final, aoSair, aoRepetir, ir }: { inicial: Partida; final?: Pedido['final']; aoSair: () => void; aoRepetir: (c: 'w' | 'b') => void; ir: (t: string, x?: string) => void }) {
  const m = useMemoria(); const [p, setP] = useState(inicial); const [fase, setFase] = useState<Fase>('aluno'); const [j, setJ] = useState<Julgamento | null>(null);
  const [mostrar, setMostrar] = useState(false); const [grau, setGrau] = useState(0); const [dicas, setDicas] = useState<[string, string, string] | null>(null); const [melhorUci, setMelhorUci] = useState('');
  const [quem, setQuem] = useState<'melhor' | 'feito'>('melhor'); const [passo, setPasso] = useState(0); const [aviso, setAviso] = useState(''); const [falhou, setFalhou] = useState(false); const [novos, setNovos] = useState(0); const [visto, setVisto] = useState<number | null>(null);
  const vez = useRef(0), previa = useRef<{ fen: string; p: Promise<Linha[]> } | null>(null), atual = useRef(p); atual.current = p;
  const [notas, setNotas] = useState<Record<string, Nota>>({}); const anotar = (f: string, n: Nota) => setNotas((o) => ({ ...o, [f]: n })); // notas das brancas, por posição
  const jogo = useMemo(() => { const g = new Chess(p.fenInicial); p.lances.forEach((l) => g.move(l.uci)); return g; }, [p]);
  const fen = jogo.fen();

  const gravar = (x: Partida) => { atual.current = x; setP(x); if (x.lances.length) memoria.salvar('partidas', x); };
  const preparar = (f: string) => { if (previa.current?.fen !== f) { const pr = analisarPosicao(motor, f); pr.then((ls) => { if (ls[0]) anotar(f, paraBrancas(f, ls[0])); }).catch(() => {}); previa.current = { fen: f, p: pr }; } return previa.current!.p; };

  // Começa (ou retoma) sempre no ponto certo.
  useEffect(() => { seguir(atual.current); return () => { vez.current++; motor.cancelar(); }; }, []);

  function seguir(x: Partida) {
    const g = new Chess(x.fenInicial); x.lances.forEach((l) => g.move(l.uci));
    if (x.resultado !== '*') { setFase('fim'); return; }
    if (g.isGameOver()) { encerrar(x, g); return; }
    if (g.turn() === x.cor) { setFase('aluno'); preparar(g.fen()); return; }
    setFase('adversario'); const v = ++vez.current; setFalhou(false);
    const inicio = Date.now();
    lanceAdversario(motor, g.fen(), x.nivel, x.lances.at(-1)?.uci.slice(2, 4)).then(async (u) => {
      await new Promise((r) => setTimeout(r, Math.max(0, 500 - (Date.now() - inicio)))); if (v !== vez.current) return;
      const l = g.move(u); som('lance'); const n = { ...x, lances: [...x.lances, { san: l.san, uci: l.lan, fen: g.fen(), aluno: false }] }; gravar(n); seguir(n);
    }).catch((e) => { if (!(e instanceof Cancelado) && v === vez.current) setFalhou(true); });
  }
  function encerrar(x: Partida, g: Chess, desistiu = false) {
    let r: Partida['resultado'] = 'e', motivo = 'Empate';
    if (desistiu) { r = 'd'; motivo = 'Você abandonou'; }
    else if (g.isCheckmate()) { r = g.turn() === x.cor ? 'd' : 'v'; motivo = 'Xeque-mate'; }
    else if (g.isStalemate()) motivo = 'Rei afogado: empate'; else if (g.isThreefoldRepetition()) motivo = 'Empate por repetição'; else if (g.isInsufficientMaterial()) motivo = 'Empate: não há peças para dar mate'; else if (g.isDraw()) motivo = 'Empate pela regra dos 50 lances';
    gravar({ ...x, resultado: r, motivo, precisao: precisao(x.lances.filter((l) => l.aluno)) }); setFase('fim'); setVisto(null);
    if (final) registrarFinal(final.id, final.objetivo === 'v' ? r === 'v' : r !== 'd');
    else if (x.adaptavel && x.lances.length >= 10) { const n = memoria.prefs.partidasAdaptadas; memoria.mudarPrefs({ nivelAdversario: proximoNivel(x.nivel, r, n), partidasAdaptadas: n + 1 }); }
  }
  async function jogar(uci: string) {
    if (fase !== 'aluno') return; const antes = fen, x = atual.current, g = new Chess(antes); const l = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    som('lance'); const v = ++vez.current; setAviso(''); setDicas(null); setGrau(0); setFalhou(false);
    const lance: LanceSalvo = { san: l.san, uci: l.lan, fen: g.fen(), aluno: true }; let n = { ...x, lances: [...x.lances, lance] }; setP(n); atual.current = n; setFase('avaliando');
    let r: Julgamento | null = null;
    try { r = await julgar(motor, antes, l.lan, await preparar(antes)); } catch (e) { if (e instanceof Cancelado) return; console.error(e); }
    if (v !== vez.current) return;
    if (r) {
      anotar(g.fen(), paraBrancas(antes, r.feito));
      n = { ...x, lances: [...x.lances, { ...lance, classe: r.classe, queda: r.queda, antes: chance(r.melhor), melhor: r.melhor.uci, pv: r.melhor.pv.slice(0, 8), tema: r.explicacao?.tema, texto: r.explicacao ? `${r.explicacao.problema}\n${r.explicacao.melhor}` : undefined }] };
      const grave = valeGuardar(r); if (grave && !final) { guardarErro(r, x.id); setNovos((k) => k + 1); }
      const i = memoria.prefs.interromper; const parar = !g.isGameOver() && grave && (i === 'erros' || (i === 'capivaradas' && r.classe === 'capivarada'));
      gravar(n); if (parar) { som('errado'); setJ(r); setMostrar(false); setQuem('melhor'); setPasso(0); setFase('interrompido'); return; }
    } else gravar(n);
    seguir(n);
  }
  function voltarLance() { const x = atual.current; const n = { ...x, lances: x.lances.slice(0, -1) }; gravar(n); setFase('aluno'); preparar(j!.fen); }
  function tentar(comDica = false) { const r = j!; voltarLance(); setMelhorUci(r.melhor.uci); setDicas(r.explicacao!.dicas); setGrau(comDica ? 1 : 0); setAviso('Encontre um lance melhor que ' + san(new Chess(r.fen).move(r.jogado).san) + '.'); setJ(null); }
  function continuar() { setJ(null); setMostrar(false); seguir(atual.current); }
  function jogarMelhor() { const u = j!.melhor.uci; voltarLance(); setJ(null); setMostrar(false); const g = new Chess(j!.fen); const l = g.move(u); som('lance'); const x = atual.current; const n = { ...x, lances: [...x.lances, { san: l.san, uci: l.lan, fen: g.fen(), aluno: true }] }; gravar(n); seguir(n); }
  function desfazer() {
    vez.current++; motor.cancelar(); previa.current = null; const x = atual.current; let ls = [...x.lances]; if (!ls.length) return;
    if (!ls.at(-1)!.aluno) ls.pop(); if (ls.at(-1)?.aluno) ls.pop(); const n = { ...x, lances: ls }; gravar(n); setDicas(null); setGrau(0); setAviso(''); seguir(n);
  }
  async function pedirDica() {
    if (dicas) { setGrau((g) => Math.min(3, g + 1)); return; }
    try { const f = fen; const ls = await preparar(f); if (!ls.length) return; setMelhorUci(ls[0].uci); setDicas(dicasPara(f, ls[0], ls[0].pv)); setGrau(1); } catch { setAviso('A dica não ficou pronta. Tente de novo.'); }
  }

  let vista = { fen, ultimo: p.lances.at(-1)?.uci as string | undefined }, formas = [] as ReturnType<typeof seta>[];
  if (fase === 'interrompido' && mostrar && j) { const pv = quem === 'melhor' ? j.melhor.pv : j.feito.pv; vista = posicaoEm(j.fen, pv, passo) as typeof vista; if (passo === 0) formas = [seta(j.melhor.uci, 'green'), seta(j.jogado, 'red')]; }
  else if (fase === 'interrompido' && j) { const r = j.feito.pv[1]; if (r) formas = [seta(r, 'red')]; }
  else if (fase === 'aluno' && dicas && grau >= 2) formas = grau === 2 ? [casa(melhorUci.slice(0, 2))] : [seta(melhorUci, 'blue')];
  else if (fase === 'fim' && visto !== null) { const l = p.lances[visto]; vista = { fen: visto ? p.lances[visto - 1].fen : p.fenInicial, ultimo: undefined }; formas = [seta(l.uci, 'red'), ...(l.melhor ? [seta(l.melhor, 'green')] : [])]; }

  const nota = fase === 'interrompido' && mostrar && j ? paraBrancas(j.fen, quem === 'melhor' ? j.melhor : j.feito) : notas[vista.fen];
  const meu = fase === 'aluno' ? p.lances.at(-2) : fase === 'adversario' ? p.lances.at(-1) : undefined; const veredito = m.prefs.barra && meu?.aluno && meu.classe ? <p className="seu-lance">Seu lance {san(meu.san)}: <span className={`etq ${meu.classe}`}>{NOME_CLASSE[meu.classe]}</span></p> : null;
  const tab = <Tabuleiro fen={vista.fen} ultimo={vista.ultimo} lado={p.cor} jogavel={fase === 'aluno'} aoJogar={jogar} formas={formas} />;
  const erros = p.lances.map((l, i) => ({ l, i })).filter(({ l }) => l.aluno && (l.classe === 'erro' || l.classe === 'capivarada'));
  return <Tela topo={p.titulo && <h1 className="titulo-tab">{p.titulo}</h1>} tabuleiro={m.prefs.barra ? <Regua fen={vista.fen} lado={p.cor} nota={nota}>{tab}</Regua> : tab}>
    {fase === 'interrompido' && j && !mostrar && <Fala tom={j.classe === 'capivarada' ? 'ruim' : 'alerta'} titulo={j.matePerdido && j.classe !== 'capivarada' && j.classe !== 'erro' ? 'Você deixou passar um mate' : j.classe === 'capivarada' ? 'Capivarada! Vamos olhar de novo' : 'Este lance é um erro'} texto={j.explicacao!.problema}>
      <p className="nota">{resumoChance(j.melhor, j.feito)}</p>
      <div className="pilha"><button className="principal" onClick={() => tentar()}><Icone n="desfazer" /> Tentar de novo</button><button onClick={() => tentar(true)}><Icone n="dica" /> Quero uma dica</button><button onClick={() => setMostrar(true)}>Mostrar o melhor lance</button><button className="simples" onClick={continuar}>Continuar assim mesmo</button></div></Fala>}
    {fase === 'interrompido' && j && mostrar && <Fala titulo="O melhor lance" texto={j.explicacao!.melhor}>
      <div className="opcoes"><button aria-pressed={quem === 'melhor'} onClick={() => { setQuem('melhor'); setPasso(0); }}>Melhor lance</button><button aria-pressed={quem === 'feito'} onClick={() => { setQuem('feito'); setPasso(0); }}>O seu lance</button></div>
      <Sequencia fen={j.fen} ucis={(quem === 'melhor' ? j.melhor.pv : j.feito.pv).slice(0, 8)} passo={passo} aoMudar={setPasso} nome={quem === 'melhor' ? 'Se jogar o melhor lance' : 'Se jogar o seu lance'} />
      <div className="pilha"><button className="principal" onClick={jogarMelhor}>Jogar o melhor lance</button><button className="simples" onClick={continuar}>Continuar com o meu lance</button></div></Fala>}
    {fase === 'aluno' && <Fala titulo={jogo.isCheck() ? 'Você está em xeque' : 'Sua vez'} texto={[aviso, dicas && grau ? dicas[grau - 1] : '', !p.lances.length && final ? final.dica : ''].filter(Boolean).join('\n') || undefined}>
      {veredito}<div className="pilha"><button onClick={pedirDica} disabled={grau >= 3}><Icone n="dica" /> {grau === 0 ? 'Dica' : grau >= 3 ? 'Não há mais dicas' : 'Mais uma dica'}</button></div></Fala>}
    {fase === 'avaliando' && <Fala titulo="O professor está olhando o seu lance" />}
    {fase === 'adversario' && <Fala titulo={falhou ? 'O computador não respondeu' : 'O computador está pensando'}>{veredito}{falhou && <button className="principal" onClick={() => seguir(atual.current)}>Tentar de novo</button>}</Fala>}
    {fase === 'fim' && <Fala tom={p.resultado === 'v' ? 'bom' : 'neutro'} titulo={p.resultado === 'v' ? 'Você venceu!' : p.resultado === 'd' ? 'Você perdeu desta vez' : 'Empate'} texto={p.motivo + '.'}>
      {p.precisao !== null && p.precisao !== undefined && <p>Precisão dos seus lances: <strong>{p.precisao}%</strong></p>}
      {erros.length ? <><h3>Momentos para rever</h3><div className="lista">{erros.map(({ l, i }) => <button key={i} className={visto === i ? 'sel' : ''} onClick={() => setVisto(visto === i ? null : i)}><strong>{Math.floor(i / 2) + 1}{i % 2 ? '…' : '.'} {san(l.san)}</strong> <span className={`etq ${l.classe}`}>{NOME_CLASSE[l.classe!]}</span></button>)}</div>{visto !== null && <p className="explica">{p.lances[visto].texto?.split('\n').join(' ')}</p>}</> : p.lances.some((l) => l.queda !== undefined) && <p>Nenhum erro grave nos lances que ficaram na partida. Muito bem!</p>}
      {novos > 0 && <p>{novos === 1 ? 'Um erro entrou' : `${novos} erros entraram`} no Banco de Capivaradas para revisão a partir de amanhã.</p>}
      {p.adaptavel && !final && <p>Próximo adversário: <strong>{m.prefs.nivelAdversario}</strong>.</p>}
      <div className="pilha"><button className="principal" onClick={() => aoRepetir(p.cor === 'w' ? 'b' : 'w')}>{final ? 'Tentar outra vez' : 'Jogar outra, com a outra cor'}</button>{!final && p.lances.length > 0 && <button onClick={() => ir('analise', p.id)}>Ver a partida inteira</button>}<button className="simples" onClick={aoSair}>Sair</button></div></Fala>}
    <Lances lances={p.lances} fen0={p.fenInicial} />
    {fase !== 'fim' && <div className="linha rodape"><button onClick={desfazer} disabled={!p.lances.some((l) => l.aluno) || fase === 'interrompido'}><Icone n="desfazer" /> Desfazer</button>
      <Confirmar rotulo="Abandonar" pergunta="Abandonar esta partida?" sim="Sim, abandonar" aoConfirmar={() => { vez.current++; motor.cancelar(); if (atual.current.lances.length) encerrar(atual.current, jogo, true); else aoSair(); }} /><button className="simples" onClick={aoSair}>Sair e guardar</button></div>}
  </Tela>;
}
export function Lances({ lances, fen0, atual, aoIr }: { lances: LanceSalvo[]; fen0: string; atual?: number; aoIr?: (i: number) => void }) {
  const fim = useRef<HTMLDivElement>(null); useEffect(() => { const e = fim.current; if (!e) return; if (atual === undefined) e.scrollTop = e.scrollHeight; else e.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }); }, [lances.length, atual]);
  if (!lances.length) return null; const pretas = fen0.split(' ')[1] === 'b', n0 = +fen0.split(' ')[5]; const linhas: (LanceSalvo & { i: number } | null)[][] = [];
  lances.forEach((l, i) => { const k = i + (pretas ? 1 : 0); (linhas[k >> 1] ??= [null, null])[k % 2] = { ...l, i }; });
  return <div className="planilha" ref={fim}>{linhas.map((x, k) => <div key={k}><span>{n0 + k}.</span>{x.map((l, c) => l ? <button key={c} disabled={!aoIr} className={`${l.classe && l.aluno ? l.classe : ''} ${atual === l.i + 1 ? 'sel' : ''}`} onClick={() => aoIr?.(l.i + 1)}>{san(l.san)}{l.aluno && l.classe === 'capivarada' ? '??' : l.aluno && l.classe === 'erro' ? '?' : ''}</button> : <i key={c}>{c === 0 ? '…' : ''}</i>)}</div>)}</div>;
}
