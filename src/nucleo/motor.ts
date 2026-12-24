import { Chess } from 'chess.js';
import type { Nota } from './avaliacao';

export interface Linha extends Nota { uci: string; pv: string[]; prof: number }
export interface Pedido { prof?: number; tempo?: number; linhas?: number; somente?: string[] }
export interface Canal { enviar(cmd: string): void; aoReceber(f: (l: string) => void): void; fechar(): void }

/**
 * Conversa com o Stockfish. Garante três coisas que o projeto antigo não garantia:
 * 1. posição encerrada nunca vai ao motor; 2. todo pedido tem tempo limite;
 * 3. se o motor travar, ele é reiniciado e a fila continua.
 */
export class Motor {
  private canal: Canal | null = null;
  private pronto: Promise<void> | null = null;
  private fila: Promise<unknown> = Promise.resolve();
  private ouvinte: ((l: string) => void) | null = null;
  private linhasAtuais = 1;
  private geracao = 0;
  /** Lance que o motor escolheu de fato (difere da linha 1 quando a força é limitada). */
  escolhido = '';
  constructor(private criar: () => Canal) {}

  private iniciar(): Promise<void> {
    if (this.pronto) return this.pronto;
    this.pronto = new Promise<void>((ok, falha) => {
      const canal = this.criar(); this.canal = canal; this.linhasAtuais = 1;
      const limite = setTimeout(() => { this.reiniciar(); falha(new Error('O motor não iniciou')); }, 30000);
      canal.aoReceber((l) => {
        if (l === 'uciok') { canal.enviar('setoption name Hash value 32'); canal.enviar('isready'); }
        else if (l === 'readyok' && limite) { clearTimeout(limite); ok(); }
        this.ouvinte?.(l);
      });
      canal.enviar('uci');
    });
    this.pronto.catch(() => {});
    return this.pronto;
  }

  private reiniciar() { try { this.canal?.fechar(); } catch { /* já fechado */ } this.canal = null; this.pronto = null; this.ouvinte = null; }

  /** Interrompe análises pendentes (por exemplo, ao desfazer um lance). */
  cancelar() { this.geracao++; this.canal?.enviar('stop'); }

  analisar(fen: string, p: Pedido = {}): Promise<Linha[]> {
    const ger = this.geracao;
    const tarefa = this.fila.then(async () => {
      if (ger !== this.geracao) throw new Cancelado();
      const jogo = new Chess(fen);
      if (jogo.isCheckmate() || jogo.isStalemate() || jogo.isInsufficientMaterial()) return [];
      for (let tentativa = 0; ; tentativa++) {
        try { return await this.executar(fen, p); }
        catch (e) { if (tentativa >= 1) throw e; }
      }
    });
    this.fila = tarefa.catch(() => {});
    return tarefa;
  }

  private async executar(fen: string, p: Pedido): Promise<Linha[]> {
    await this.iniciar();
    const canal = this.canal!, tempo = p.tempo ?? 1500, n = p.linhas ?? 1;
    if (n !== this.linhasAtuais) { canal.enviar(`setoption name MultiPV value ${n}`); this.linhasAtuais = n; }
    return new Promise<Linha[]>((ok, falha) => {
      const achadas = new Map<number, Linha>();
      const limite = setTimeout(() => { this.reiniciar(); falha(new Error('O motor demorou demais')); }, tempo + 10000);
      this.ouvinte = (l) => {
        if (l.startsWith('info ') && l.includes(' pv ') && !/ (lower|upper)bound/.test(l)) {
          const prof = +(/ depth (\d+)/.exec(l)?.[1] ?? 0), i = +(/ multipv (\d+)/.exec(l)?.[1] ?? 1);
          const s = / score (cp|mate) (-?\d+)/.exec(l); if (!s) return;
          const pv = l.slice(l.indexOf(' pv ') + 4).trim().split(' ');
          achadas.set(i, { uci: pv[0], pv, prof, cp: s[1] === 'cp' ? +s[2] : 0, mate: s[1] === 'mate' ? +s[2] : null });
        } else if (l.includes('CRITICAL ERROR')) {
          clearTimeout(limite); this.reiniciar(); falha(new Error('Posição não aceita pelo motor'));
        } else if (l.startsWith('bestmove')) {
          clearTimeout(limite); this.ouvinte = null; this.escolhido = l.split(' ')[1];
          ok([...achadas.entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]));
        }
      };
      canal.enviar(`position fen ${fen}`);
      canal.enviar(`go depth ${p.prof ?? 14} movetime ${tempo}` + (p.somente ? ` searchmoves ${p.somente.join(' ')}` : ''));
    });
  }
}
export class Cancelado extends Error { constructor() { super('cancelado'); } }

function temSimd(): boolean {
  try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); }
  catch { return false; }
}

export function criarNoNavegador(): Canal {
  // Aparelhos antigos, sem SIMD, usam a versão anterior do motor.
  const arquivo = temSimd() ? 'motor/stockfish-19-lite-single.js' : 'motor/antigo/stockfish.wasm.js';
  const w = new Worker(new URL(arquivo, document.baseURI));
  return {
    enviar: (c) => w.postMessage(c),
    aoReceber: (f) => { w.onmessage = (e) => { for (const l of String(e.data).split('\n')) f(l.trim()); }; w.onerror = (e) => console.error('motor', e.message); },
    fechar: () => w.terminate(),
  };
}
