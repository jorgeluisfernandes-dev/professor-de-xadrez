// Mede a força dos níveis: joga nível contra nível e contra o Stockfish limitado a 1320.
import { Chess } from 'chess.js';
import { lanceAdversario } from '../src/nucleo/adversario';
import { motorNode } from './motor-node';
const [a, b, n] = [process.argv[2], process.argv[3], +(process.argv[4] ?? 20)];
const m = motorNode(), sf = motorNode(['setoption name UCI_LimitStrength value true', `setoption name UCI_Elo value ${b.startsWith('sf') ? b.slice(2) : 1320}`]);
let pts = 0;
for (let i = 0; i < n; i++) {
  const g = new Chess(); let ult: string | undefined; const aBrancas = i % 2 === 0;
  let n1 = 0; let adj = 0;
  while (!g.isGameOver() && n1++ < 140) {
    adj = material(g); if (Math.abs(adj) >= 12) break;
    const vezA = (g.turn() === 'w') === aBrancas, quem = vezA ? a : b;
    const u = quem.startsWith('sf') ? (await sfLance(g.fen())) : await lanceAdversario(m, g.fen(), quem.startsWith('r') ? { ruido: +quem.slice(1).split(':')[0], prof: +quem.split(':')[1] } : +quem, ult);
    ult = g.move(u).to;
  }
  pts += g.isCheckmate() ? ((g.turn() === 'w') === aBrancas ? 0 : 1) : Math.abs(adj) >= 5 && !g.isGameOver() ? ((adj > 0) === aBrancas ? 1 : 0) : 0.5;
}
function material(g: Chess) { const v: any = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }; return g.board().flat().reduce((s, p) => s + (p ? (p.color === 'w' ? 1 : -1) * v[p.type] : 0), 0); }
async function sfLance(fen: string) { await sf.analisar(fen, { prof: 30, tempo: 60 }); return sf.escolhido; }
const s = Math.max(0.02, Math.min(0.98, pts / n));
console.log(`${a} x ${b}: ${pts}/${n}  diferença estimada ${Math.round(-400 * Math.log10(1 / s - 1))}`);
m.encerrar(); sf.encerrar(); process.exit(0);
