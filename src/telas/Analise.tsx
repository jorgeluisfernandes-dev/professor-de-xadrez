import { useEffect, useRef, useState } from 'react';

import { chance, inverter, precisao, textoNota, type Nota } from '../nucleo/avaliacao';
import { analisarPosicao, julgar } from '../nucleo/julgar';
import { guardarErro, valeGuardar } from '../nucleo/cartoes';
import { memoria, type LanceSalvo, type Partida } from '../nucleo/memoria';
import { buscarPartidas, lerPgn } from '../nucleo/importar';
import { validarFen } from '../nucleo/posicao';
import { san } from '../nucleo/notacao';
import type { Pedido } from './Jogar';
import { carregarAberturas, nomeAbertura } from './Aberturas';
import { Lances } from './Jogar';
import { Fala, Icone, Regua, Tabuleiro, Tela, motor, paraBrancas, seta, useMemoria } from './comum';

const RES = { v: 'Vitória', d: 'Derrota', e: 'Empate', '*': 'Em andamento' };
export function Analise({ id, ir, jogarPosicao }: { id?: string; ir: (t: string, x?: string) => void; jogarPosicao: (p: Pedido) => void }) {
  const m = useMemoria(); const p = id ? m.um('partidas', id) : undefined; const [texto, setTexto] = useState(''), [msg, setMsg] = useState(''), [ocupado, setOcupado] = useState(false), [limite, setLimite] = useState(15);
  if (p) return <Rever key={p.id} p={p} aoSair={() => ir('analise')} jogarPosicao={jogarPosicao} />;
  const guardar = (ps: Partida[], extra = '') => { const novas = ps.filter((x) => !m.um('partidas', x.id)); novas.forEach((x) => m.salvar('partidas', x)); setMsg((novas.length ? `${novas.length} ${novas.length === 1 ? 'partida nova' : 'partidas novas'}.` : ps.length ? 'Você já tinha estas partidas.' : 'Nenhuma partida encontrada.') + extra); if (novas.length === 1 && ps.length === 1) ir('analise', novas[0].id); };
  const ler = (t: string) => { const v = t.trim(); if (!v) return; if (/^[^\s/]+(\/[^\s/]+){7}\s/.test(v)) { const e = validarFen(v); if (e) setMsg(e); else jogarPosicao({ fen: v, cor: v.split(/\s+/)[1] as 'w' | 'b', nivel: m.prefs.nivelAdversario, titulo: 'Posição escolhida' }); return; } const r = lerPgn(v, m.prefs.usuarioChesscom || m.prefs.usuarioLichess); if (!r.partidas.length) { setMsg('Não consegui ler esta partida. Confira se é um texto PGN.'); return; } guardar(r.partidas, r.ruins ? ` ${r.ruins} não puderam ser lidas.` : ''); setTexto(''); };
  const buscar = async (s: 'lichess' | 'chesscom') => { const u = s === 'lichess' ? m.prefs.usuarioLichess : m.prefs.usuarioChesscom; if (!u.trim()) { setMsg('Escreva o seu nome de usuário.'); return; } setOcupado(true); setMsg('Buscando…'); try { guardar(await buscarPartidas(s, u)); } catch (e) { setMsg(e instanceof TypeError ? 'Sem conexão com o site. Esta função precisa de internet.' : (e as Error).message); } setOcupado(false); };
  const lista = m.todos('partidas').filter((x) => x.lances.length > 1).sort((a, b) => b.inicio - a.inicio);
  return <div className="pagina"><h1>Análise de partidas</h1>
    <div className="duas"><section className="cartao"><h2>Buscar suas partidas</h2>{(['chesscom', 'lichess'] as const).map((s) => <form key={s} className="campo-linha" onSubmit={(e) => { e.preventDefault(); void buscar(s); }}><label className="campo">Usuário no {s === 'lichess' ? 'Lichess' : 'Chess.com'}<input autoCapitalize="none" autoComplete="off" value={s === 'lichess' ? m.prefs.usuarioLichess : m.prefs.usuarioChesscom} onChange={(e) => m.mudarPrefs(s === 'lichess' ? { usuarioLichess: e.target.value } : { usuarioChesscom: e.target.value })} /></label><button disabled={ocupado}>Buscar</button></form>)}</section>
      <section className="cartao"><h2>Colar uma partida</h2><label className="campo">Texto PGN, ou uma posição FEN<textarea rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} /></label><div className="linha"><button onClick={() => ler(texto)} disabled={!texto.trim()}>Abrir</button><label className="botao">Abrir arquivo<input type="file" accept=".pgn,.txt" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) ler(await f.text()); e.target.value = ''; }} /></label></div></section></div>
    {msg && <p className="aviso" role="status">{msg}</p>}
    <h2>Suas partidas</h2>{!lista.length && <p>As partidas que você jogar aparecem aqui.</p>}
    <div className="lista">{lista.slice(0, limite).map((x) => <button key={x.id} onClick={() => ir('analise', x.id)}><strong>{x.titulo ?? `Contra o computador (${x.nivel > 1800 ? 'força máxima' : x.nivel})`}</strong> <small>{RES[x.resultado]} · {x.cor === 'w' ? 'brancas' : 'pretas'} · {new Date(x.inicio).toLocaleDateString('pt-BR')} · {Math.ceil(x.lances.length / 2)} lances{x.precisao != null ? ` · precisão ${x.precisao}%` : ''}</small></button>)}</div>{lista.length > limite && <button onClick={() => setLimite(limite + 20)}>Mostrar mais</button>}</div>;
}
type LanceNota = LanceSalvo & { nota?: Nota }; // nota do ponto de vista das brancas, depois do lance
function Rever({ p, aoSair, jogarPosicao }: { p: Partida; aoSair: () => void; jogarPosicao: (x: Pedido) => void }) {
  const m = useMemoria(), barra = m.prefs.barra; const [vivas, setVivas] = useState<Record<string, Nota>>({});
  const [n, setN] = useState(0), [prog, setProg] = useState<number | null>(null), [ab, setAb] = useState(''), [erro, setErro] = useState(''), [guardados, setGuardados] = useState<number | null>(null); const vivo = useRef(true); const ls = p.lances as LanceNota[]; const completa = ls.some((l) => l.nota);
  useEffect(() => { vivo.current = true; carregarAberturas().then((c) => { if (vivo.current) setAb(nomeAbertura(c, ls.map((l) => l.fen))); }).catch(() => {}); return () => { vivo.current = false; motor.cancelar(); }; }, []);
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).matches('input,textarea,select')) return; if (e.key === 'ArrowRight') setN((x) => Math.min(ls.length, x + 1)); if (e.key === 'ArrowLeft') setN((x) => Math.max(0, x - 1)); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [ls.length]);
  async function analisar(cor: 'w' | 'b') {
    setErro(''); setProg(0); const out: LanceNota[] = []; let fen = p.fenInicial, k = 0, guard = 0;
    try {
      for (const l of ls) {
        const branco = fen.split(' ')[1] === 'w', aluno = (branco ? 'w' : 'b') === cor; const j = await julgar(motor, fen, l.uci, undefined, 12, 700); if (!vivo.current) return;
        const nota: Nota = branco ? { cp: j.feito.cp, mate: j.feito.mate } : inverter(j.feito);
        out.push({ san: l.san, uci: l.uci, fen: l.fen, aluno, classe: j.classe, queda: j.queda, antes: chance(j.melhor), melhor: j.melhor.uci, pv: j.melhor.pv.slice(0, 8), tema: j.explicacao?.tema, texto: j.explicacao && j.queda >= 5 ? `${j.explicacao.problema}\n${j.explicacao.melhor}` : undefined, nota });
        if (aluno && valeGuardar(j) && !(p.origem === 'app' && l.classe)) { guardarErro(j, p.id); guard++; }
        fen = l.fen; setProg(++k);
      }
      const r = p.resultado === '*' || p.resultado === 'e' || cor === p.cor ? p.resultado : p.resultado === 'v' ? 'd' : 'v';
      memoria.salvar('partidas', { ...p, cor, resultado: r, lances: out, precisao: precisao(out.filter((l) => l.aluno)) }); setGuardados(guard);
    } catch { if (vivo.current) setErro('A análise parou. Tente de novo.'); } finally { if (vivo.current) setProg(null); }
  }
  const l = n ? ls[n - 1] : null, fenAntes = n > 1 ? ls[n - 2].fen : p.fenInicial, fen = l ? l.fen : p.fenInicial; const errosMeus = ls.map((x, i) => ({ x, i })).filter(({ x }) => x.aluno && (x.classe === 'erro' || x.classe === 'capivarada')); const prox = errosMeus.find(({ i }) => i + 1 > n);
  // Sem análise completa, a barra avalia só a posição que está na tela.
  const notaVista = l?.nota ?? vivas[fen];
  useEffect(() => {
    if (!barra || prog !== null || notaVista) return; let vale = true;
    const t = setTimeout(() => { motor.cancelar(); analisarPosicao(motor, fen).then((x) => { if (vale && x[0]) setVivas((o) => ({ ...o, [fen]: paraBrancas(fen, x[0]) })); }).catch(() => {}); }, 250);
    return () => { vale = false; clearTimeout(t); };
  }, [fen, prog, barra, !!notaVista]);
  const tab = <Tabuleiro fen={fen} ultimo={l?.uci} lado={p.cor} formas={l?.melhor && l.melhor !== l.uci && (l.queda ?? 0) >= 5 ? [seta(l.melhor, 'green')] : []} />;
  const NC = { capivarada: 'Capivarada', erro: 'Erro', imprecisao: 'Imprecisão', bom: 'Bom lance', melhor: 'Ótimo lance' };
  return <Tela topo={<h1 className="titulo-tab">{p.titulo ?? 'Partida contra o computador'}</h1>} tabuleiro={<>{barra ? <Regua fen={fen} lado={p.cor} nota={notaVista}>{tab}</Regua> : tab}
    <div className="linha centro"><button aria-label="Início" disabled={!n} onClick={() => setN(0)}>Início</button><button disabled={!n} onClick={() => setN(n - 1)}><Icone n="esq" /> Voltar</button><button disabled={n >= ls.length} onClick={() => setN(n + 1)}>Avançar <Icone n="dir" /></button></div></>}>
    {ab && <p className="nota">{ab}</p>}
    {completa && <Grafico ls={ls} n={n} aoIr={setN} />}
    {prog !== null ? <Fala titulo="Analisando a partida"><progress max={ls.length} value={prog} /><p>{prog} de {ls.length} lances</p></Fala>
      : l ? <Fala tom={l.classe === 'capivarada' ? 'ruim' : l.classe === 'erro' ? 'alerta' : 'neutro'} titulo={`${san(l.san)}${l.classe ? ': ' + NC[l.classe] : ''}`} texto={l.texto}>{l.nota && !l.san.endsWith('#') && <p className="nota">Avaliação para as brancas: {textoNota(l.nota)}</p>}{l.melhor && (l.queda ?? 0) >= 5 && <button onClick={() => jogarPosicao({ fen: fenAntes, cor: fenAntes.split(' ')[1] as 'w' | 'b', nivel: memoria.prefs.nivelAdversario, titulo: 'Jogar a partir daqui' })}>Jogar a partir desta posição</button>}</Fala>
      : <Fala titulo={completa ? 'Partida analisada' : 'Pronta para analisar'}>{p.precisao != null && <p>Precisão dos seus lances: <strong>{p.precisao}%</strong></p>}{guardados !== null && guardados > 0 && <p>{guardados} {guardados === 1 ? 'erro foi' : 'erros foram'} para o Banco de Capivaradas.</p>}{erro && <p>{erro}</p>}
        <div className="pilha">{!completa && (p.origem === 'app' ? <button className="principal" onClick={() => analisar(p.cor)}>Analisar todos os lances</button> : <><button className={p.cor === 'w' ? 'principal' : ''} onClick={() => analisar('w')}>Analisar: eu joguei de brancas</button><button className={p.cor === 'b' ? 'principal' : ''} onClick={() => analisar('b')}>Analisar: eu joguei de pretas</button></>)}</div></Fala>}
    {prog === null && prox && <button className="principal" onClick={() => setN(prox.i + 1)}>Ir para o próximo erro meu</button>}
    <Lances lances={ls} fen0={p.fenInicial} atual={n} aoIr={setN} /><div className="linha rodape"><button className="simples" onClick={aoSair}>Voltar às partidas</button></div></Tela>;
}
function Grafico({ ls, n, aoIr }: { ls: LanceNota[]; n: number; aoIr: (n: number) => void }) {
  const W = 600, H = 120, pts = ls.map((l, i) => [((i + 1) / ls.length) * W, H - (l.nota ? chance(l.nota) : 50) / 100 * H]); const d = `M0 ${H / 2}` + pts.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return <svg className="grafico" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Chance de vitória das brancas ao longo da partida" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); aoIr(Math.max(1, Math.min(ls.length, Math.round(((e.clientX - r.left) / r.width) * ls.length)))); }}>
    <path d={`${d}L${W} ${H}L0 ${H}Z`} className="area" /><path d={`M0 ${H / 2}H${W}`} className="meio" /><path d={d} className="linha-g" />{ls.map((l, i) => l.aluno && (l.classe === 'capivarada' || l.classe === 'erro') && <ellipse key={i} cx={pts[i][0]} cy={pts[i][1]} rx="6" ry="5" className={l.classe} />)}{n > 0 && <path d={`M${pts[n - 1][0]} 0V${H}`} className="cursor" />}</svg>;
}
