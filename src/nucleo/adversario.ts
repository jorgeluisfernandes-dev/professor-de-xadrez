import { Chess } from 'chess.js';
import { chance } from './avaliacao';
import type { Motor } from './motor';

const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * O nível mínimo do Stockfish equivale a cerca de 1320, forte demais para quem está entre 800 e 1000.
 * Aqui o motor avalia todos os lances e o adversário escolhe com "ruído humano": quanto menor o nível, maior o ruído.
 * Os valores foram calibrados com partidas automáticas (scripts/calibrar.ts).
 */
export const NIVEIS: Record<number, { ruido: number; prof: number }> = {
  400: { ruido: 17, prof: 3 }, 600: { ruido: 13, prof: 4 }, 800: { ruido: 10.3, prof: 4 }, 1000: { ruido: 8.3, prof: 5 },
  1200: { ruido: 6.5, prof: 5 }, 1400: { ruido: 5.4, prof: 6 }, 1600: { ruido: 4.2, prof: 7 }, 1800: { ruido: 3.2, prof: 8 },
};
/** Usado nos finais práticos. */
export const FORCA_MAXIMA = 9999;
export const NIVEL_MIN = 400, NIVEL_MAX = 1800;

export function parametros(nivel: number) {
  const n = Math.max(NIVEL_MIN, Math.min(NIVEL_MAX, nivel));
  const a = Math.min(NIVEL_MAX - 200, Math.floor(n / 200) * 200), b = a + 200, t = (n - a) / 200;
  return { ruido: NIVEIS[a].ruido * (1 - t) + NIVEIS[b].ruido * t, prof: Math.round(NIVEIS[a].prof * (1 - t) + NIVEIS[b].prof * t) };
}

export async function lanceAdversario(motor: Motor, fen: string, nivel: number | { ruido: number; prof: number }, ultimoDestino?: string, sorteio = Math.random): Promise<string> {
  const jogo = new Chess(fen);
  const legais = jogo.moves({ verbose: true });
  if (!legais.length) throw new Error('Sem lances');
  if (nivel === FORCA_MAXIMA) return (await motor.analisar(fen, { prof: 18, tempo: 1200 }))[0].uci;
  const base = typeof nivel === 'number' ? parametros(nivel) : nivel;
  const prof = base.prof;
  let linhas = await motor.analisar(fen, { prof, tempo: 1500, linhas: Math.min(legais.length, 60) });
  // Com vantagem esmagadora até um iniciante joga com rumo: menos ruído, e um pouco mais de cálculo, para a partida terminar.
  const ganho = linhas[0] && (linhas[0].mate !== null ? linhas[0].mate > 0 : linhas[0].cp > 700);
  if (ganho && prof < 9 && (linhas[0].mate !== null || linhas[0].cp > 1000)) linhas = await motor.analisar(fen, { prof: 9, tempo: 1500, linhas: Math.min(legais.length, 60) });
  const ruido = base.ruido * (ganho ? 0.35 : 1);
  let melhor = linhas[0]?.uci ?? legais[0].lan, maior = -Infinity;
  for (const l of linhas) {
    const m = legais.find((x) => x.lan === l.uci); if (!m) continue;
    // A chance satura em posição ganha; o material e o mate mantêm o rumo até o fim.
    let v = chance(l) + (l.mate === null ? Math.max(-20, Math.min(20, l.cp / 100)) * 0.7 : l.mate > 0 ? 14 + 3 * Math.max(0, 6 - l.mate) : -14);
    // Pessoas enxergam capturas óbvias e recapturas com mais facilidade.
    if (m.captured) v += Math.min(8, 2 + VALOR[m.captured]) * (m.to === ultimoDestino ? 1.5 : 1) * (ruido / 14);
    v += ruido * -Math.log(-Math.log(sorteio() || 1e-9));
    if (v > maior) { maior = v; melhor = l.uci; }
  }
  return melhor;
}

/** Ajuste do adversário adaptável após cada partida. */
export function proximoNivel(nivel: number, resultado: 'v' | 'd' | 'e', partidas: number): number {
  const passo = partidas < 6 ? 80 : 40;
  const n = nivel + (resultado === 'v' ? passo : resultado === 'd' ? -passo : 0);
  return Math.max(NIVEL_MIN, Math.min(NIVEL_MAX, n));
}
