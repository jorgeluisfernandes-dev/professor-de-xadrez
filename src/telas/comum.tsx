import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';
import { Chessground } from '@lichess-org/chessground';
import type { Api } from '@lichess-org/chessground/api';
import type { DrawShape } from '@lichess-org/chessground/draw';
import type { Key } from '@lichess-org/chessground/types';
import { Chess, type Square } from 'chess.js';
import { Motor, criarNoNavegador } from '../nucleo/motor';
import { memoria } from '../nucleo/memoria';
import { chance, inverter, notaCurta, textoNota, type Nota } from '../nucleo/avaliacao';
import { falarTexto, san, uciParaMove, usarNotacao } from '../nucleo/notacao';

export const motor = new Motor(criarNoNavegador);
export const useMemoria = () => { useSyncExternalStore(memoria.ouvir, () => memoria.versao); usarNotacao(memoria.prefs.notacao); return memoria; };

// ---- Voz e som ----------------------------------------------------------------
export function falar(t: string) {
  const s = window.speechSynthesis; if (!s) return; s.cancel();
  const u = new SpeechSynthesisUtterance(falarTexto(t)); u.lang = 'pt-BR'; u.rate = 0.95;
  const v = s.getVoices(); u.voice = v.find((x) => x.lang.replace('_', '-') === 'pt-BR') ?? v.find((x) => x.lang.startsWith('pt')) ?? null; s.speak(u);
}
export const calar = () => window.speechSynthesis?.cancel();
let audio: AudioContext | null = null;
export function som(tipo: 'lance' | 'certo' | 'errado') {
  if (!memoria.prefs.som) return;
  try {
    audio ??= new AudioContext(); const notas = tipo === 'lance' ? [220] : tipo === 'certo' ? [523, 784] : [196, 147];
    notas.forEach((f, i) => { const o = audio!.createOscillator(), g = audio!.createGain(), t = audio!.currentTime + i * 0.12; o.type = tipo === 'lance' ? 'triangle' : 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + (tipo === 'lance' ? 0.07 : 0.22)); o.connect(g).connect(audio!.destination); o.start(t); o.stop(t + 0.25); });
  } catch { /* sem áudio */ }
}

// ---- Tabuleiro ----------------------------------------------------------------
export const seta = (uci: string, cor: 'green' | 'red' | 'blue' | 'yellow' = 'green'): DrawShape => ({ orig: uci.slice(0, 2) as Key, dest: uci.slice(2, 4) as Key, brush: cor });
export const casa = (c: string, cor: 'green' | 'red' | 'blue' | 'yellow' = 'blue'): DrawShape => ({ orig: c as Key, brush: cor });

export function Tabuleiro({ fen, lado, jogavel, aoJogar, formas = [], ultimo, aoTocar, pintar = false }: { fen: string; lado: 'w' | 'b'; jogavel?: boolean; aoJogar?: (uci: string) => void; formas?: DrawShape[]; ultimo?: string; aoTocar?: (casa: string) => void; /** Pinta a casa inteira, em vez de só um círculo. */ pintar?: boolean }) {
  const el = useRef<HTMLDivElement>(null), api = useRef<Api | null>(null), jogar = useRef(aoJogar); jogar.current = aoJogar;
  const [promo, setPromo] = useState<{ de: string; para: string; cor: 'w' | 'b' } | null>(null);
  const [volta, setVolta] = useState(0);
  const toque = useRef<{ x: number; y: number } | null>(null);
  /** Casa tocada, sem confundir o toque com o gesto de rolar a tela. */
  const soltar = (e: PointerEvent) => {
    const i = toque.current; toque.current = null; if (!aoTocar || !i || Math.hypot(e.clientX - i.x, e.clientY - i.y) > 12) return;
    const b = el.current!.querySelector('cg-board')!.getBoundingClientRect(), c = Math.floor(((e.clientX - b.left) / b.width) * 8), f = Math.floor(((e.clientY - b.top) / b.height) * 8); if (c < 0 || c > 7 || f < 0 || f > 7) return;
    aoTocar(lado === 'w' ? 'abcdefgh'[c] + (8 - f) : 'abcdefgh'[7 - c] + (f + 1));
  };
  useEffect(() => { api.current = Chessground(el.current!, { animation: { duration: 220 }, premovable: { enabled: false }, drawable: { enabled: false, visible: true, brushes: { green: { key: 'g', color: '#0b7a35', opacity: 0.92, lineWidth: 13 }, red: { key: 'r', color: '#c0160c', opacity: 0.85, lineWidth: 13 }, blue: { key: 'b', color: '#0a3fb8', opacity: 0.9, lineWidth: 13 }, yellow: { key: 'y', color: '#c77700', opacity: 0.9, lineWidth: 13 } } as any }, highlight: { lastMove: true, check: true }, movable: { free: false }, draggable: { showGhost: true }, coordinates: true });
    // O tabuleiro pode ter mudado de lugar (letra maior, título, rolagem): mede de novo a cada toque.
    const medir = () => api.current?.state.dom.bounds.clear(); const alvo = el.current!; alvo.addEventListener('pointerdown', medir, true); alvo.addEventListener('touchstart', medir, { capture: true, passive: true }); alvo.addEventListener('mousedown', medir, true);
    const ro = new ResizeObserver(() => { if (!alvo.offsetWidth) return; api.current?.redrawAll(); const alto = alvo.querySelector<HTMLElement>('cg-container')?.offsetHeight; if (alto) alvo.closest<HTMLElement>('.com-regua')?.style.setProperty('--alto', alto + 'px'); }); // a barra fica da altura exata do tabuleiro
    ro.observe(el.current!); return () => { ro.disconnect(); api.current?.destroy(); }; }, []);
  useEffect(() => { setPromo(null); }, [fen]);
  useEffect(() => {
    const g = new Chess(fen), cor = g.turn() === 'w' ? 'white' as const : 'black' as const; const dests = new Map<Key, Key[]>();
    if (jogavel) for (const m of g.moves({ verbose: true })) dests.set(m.from as Key, [...(dests.get(m.from as Key) ?? []), m.to as Key]);
    api.current!.set({ fen, orientation: lado === 'w' ? 'white' : 'black', turnColor: cor, highlight: { custom: new Map(pintar ? formas.map((f) => [f.orig, 'marca-' + f.brush] as [Key, string]) : []) }, check: g.isCheck() ? cor : false, lastMove: ultimo ? [ultimo.slice(0, 2) as Key, ultimo.slice(2, 4) as Key] : undefined, selectable: { enabled: !!jogavel }, draggable: { enabled: !!jogavel, showGhost: true },
      movable: { color: jogavel ? cor : undefined, dests, showDests: true, events: { after: (de, para) => {
        const p = g.get(de as Square);
        if (p?.type === 'p' && (para[1] === '8' || para[1] === '1')) setPromo({ de, para, cor: p.color }); else { jogar.current?.(de + para); setVolta((v) => v + 1); } // o tabuleiro sempre volta a mostrar a posição oficial
      } } } });
    api.current!.setAutoShapes(formas);
  }, [fen, lado, jogavel, ultimo, JSON.stringify(formas), volta]);
  return <div className={`tabuleiro ${aoTocar ? 'toca' : ''}`} data-vez={jogavel ? "sim" : "nao"} onPointerDown={aoTocar && ((e) => { toque.current = { x: e.clientX, y: e.clientY }; })} onPointerUp={aoTocar && soltar} onPointerCancel={() => { toque.current = null; }}><div ref={el} className="cg-wrap" />
    {promo && <div className="promocao" role="dialog" aria-label="Escolha a peça da promoção"><p>Promover a:</p><div className="linha">
      {([['q', 'Dama', 'queen'], ['r', 'Torre', 'rook'], ['b', 'Bispo', 'bishop'], ['n', 'Cavalo', 'knight']] as const).map(([t, n, c]) =>
        <button key={t} onClick={() => { const p = promo; setPromo(null); aoJogar?.(p.de + p.para + t); setVolta((v) => v + 1); }}><span className="cg-wrap amostra">{/* peça */}<i className={`peca-${c}-${promo.cor}`} /></span>{n}</button>)}
      </div><button className="simples" onClick={() => { setPromo(null); setVolta((v) => v + 1); }}>Cancelar</button></div>}
  </div>;
}
/** Passa uma nota de quem joga em `fen` para o ponto de vista das brancas. */
export const paraBrancas = (fen: string, n: Nota): Nota => { const x = { cp: n.cp, mate: n.mate }; return fen.split(' ')[1] === 'w' ? x : inverter(x); };
/** Barra de avaliação ao lado do tabuleiro, como no Lichess. `nota` é sempre das brancas; sem nota, mantém a última, mais clara. */
export function Regua({ fen, lado, nota, children }: { fen: string; lado: 'w' | 'b'; nota?: Nota | null; children: ReactNode }) {
  const ultima = useRef<Nota>({ cp: 0, mate: null }); const g = new Chess(fen); const mate = g.isCheckmate();
  const n = mate ? { cp: 0, mate: g.turn() === 'w' ? -1 : 1 } : g.isStalemate() || g.isInsufficientMaterial() ? { cp: 0, mate: null } : nota ?? null;
  useEffect(() => { if (n) ultima.current = n; });
  const v = n ?? ultima.current, c = chance(v), pct = v.mate !== null ? c : Math.max(4, Math.min(96, c)), brancas = c >= 50;
  return <div className="com-regua"><div className={`regua ${lado === 'b' ? 'virada' : ''} ${n ? '' : 'espera'}`} role="img" aria-label={mate ? 'Xeque-mate' : n ? `Avaliação para as brancas: ${textoNota(v)}` : 'Avaliando a posição'}>
    <i style={{ height: `${pct}%` }} /><b className={brancas ? 'br' : 'pr'}>{mate ? '#' : notaCurta(v)}</b></div>{children}</div>;
}
/** Tabuleiro pequeno, só para reconhecer a posição em listas. */
const GLIFO: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
export function Miniatura({ fen, lado }: { fen: string; lado: 'w' | 'b' }) {
  const b = new Chess(fen).board(); const l = lado === 'w' ? b : b.map((x) => [...x].reverse()).reverse();
  return <div className="mini" aria-hidden>{l.flat().map((p, i) => <span key={i} className={((i >> 3) + i) % 2 ? 'e' : 'c'}>{p && <b className={p.color}>{GLIFO[p.type]}{'\uFE0E'}</b>}</span>)}</div>;
}

// ---- Texto do professor -------------------------------------------------------
/** `antes` aparece entre o título e o texto. `voz` troca o que é lido em voz alta. */
export function Fala({ children, tom = 'neutro', titulo, texto, antes, voz }: { children?: ReactNode; tom?: 'neutro' | 'bom' | 'ruim' | 'alerta'; titulo?: string; texto?: string; antes?: ReactNode; voz?: string }) {
  const t = voz ?? [titulo, texto].filter(Boolean).join('. ');
  useEffect(() => { if (memoria.prefs.vozAuto && t) falar(t); return calar; }, [t]);
  return <section className={`fala ${tom}`} aria-live="polite">{titulo && <h2>{titulo}</h2>}{antes}{texto && texto.split('\n').map((x, i) => <p key={i}>{x}</p>)}{children}
    {texto && 'speechSynthesis' in window && <button className="ouvir" onClick={() => falar(t)}><Icone n="som" /> Ouvir</button>}</section>;
}
/** Percorre uma sequência de lances no tabuleiro. */
export function Sequencia({ fen, ucis, passo, aoMudar, nome }: { fen: string; ucis: string[]; passo: number; aoMudar: (n: number) => void; nome: string }) {
  const g = new Chess(fen); const itens: string[] = [];
  for (const u of ucis) { const n = g.moveNumber(), b = g.turn() === 'w'; try { const m = uciParaMove(g, u); itens.push((b ? `${n}. ` : itens.length ? '' : `${n}… `) + san(m.san)); } catch { break; } }
  return <div className="sequencia"><h3>{nome}</h3><div className="lances">{itens.map((t, i) => <button key={i} className={passo === i + 1 ? 'sel' : ''} aria-current={passo === i + 1} onClick={() => aoMudar(i + 1)}>{t}</button>)}</div>
    <div className="linha"><button disabled={passo <= 0} onClick={() => aoMudar(passo - 1)}><Icone n="esq" /> Voltar</button><button disabled={passo >= itens.length} onClick={() => aoMudar(passo + 1)}>Avançar <Icone n="dir" /></button></div></div>;
}
export function posicaoEm(fen: string, ucis: string[], n: number) { const g = new Chess(fen); let u: string | undefined; for (const x of ucis.slice(0, n)) { try { uciParaMove(g, x); u = x; } catch { break; } } return { fen: g.fen(), ultimo: u }; }

const D: Record<string, string> = {
  hoje: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4', jogar: 'M8 20h8M9 20c0-5 1-6 1-8H8l4-8 4 8h-2c0 2 1 3 1 8', banco: 'M4 6l8-3 8 3v6c0 5-4 8-8 9-4-1-8-4-8-9zM12 8v4M12 15.5v.5', treinar: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8zM12 12h.01',
  aberturas: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14', analise: 'M4 20V4M4 20h16M7 15l4-5 3 3 5-7', ajustes: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4.5v5M6 14.5v5',
  som: 'M4 10v4h4l5 4V6l-5 4zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11', esq: 'M15 5l-7 7 7 7', dir: 'M9 5l7 7-7 7', certo: 'M5 13l4 4L19 7', x: 'M6 6l12 12M18 6L6 18', desfazer: 'M9 7L4 12l5 5M4 12h10a5 5 0 010 10', dica: 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 00-4-10z',
};
export const Icone = ({ n }: { n: keyof typeof D | string }) => <svg className="icone" viewBox="0 0 24 24" aria-hidden><path d={D[n]} /></svg>;

/** O nome da abertura (ou o tema da aula) fica sempre à vista, também depois da resposta. */
export const NomeAbertura = ({ nome, rotulo = 'Abertura' }: { nome?: string; rotulo?: string }) => (nome ? <p className="abertura-nome"><small>{rotulo}</small><strong>{nome}</strong></p> : null);
export function Tela({ tabuleiro, children, topo }: { tabuleiro: ReactNode; children: ReactNode; topo?: ReactNode }) { return <div className="mesa"><div className="lado-tab">{topo}{tabuleiro}</div><div className="lado-texto">{children}</div></div>; }
export function Confirmar({ rotulo, pergunta, sim, aoConfirmar, className }: { rotulo: string; pergunta: string; sim: string; aoConfirmar: () => void; className?: string }) {
  const [a, setA] = useState(false);
  return a ? <div className="confirmar"><p>{pergunta}</p><div className="linha"><button className="perigo" onClick={() => { setA(false); aoConfirmar(); }}>{sim}</button><button onClick={() => setA(false)}>Cancelar</button></div></div> : <button className={className} onClick={() => setA(true)}>{rotulo}</button>;
}
