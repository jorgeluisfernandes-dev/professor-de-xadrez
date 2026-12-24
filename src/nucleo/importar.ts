import { Chess } from 'chess.js';
import type { LanceSalvo, Partida } from './memoria';

/** Lê um PGN com uma ou várias partidas. Partidas com erro são puladas e contadas. */
export function lerPgn(texto: string, usuario = ''): { partidas: Partida[]; ruins: number } {
  const blocos = texto.replace(/\r/g, '').split(/\n(?=\[Event )/).map((b) => b.trim()).filter(Boolean); const partidas: Partida[] = []; let ruins = 0; const u = usuario.trim().toLowerCase();
  for (const b of blocos) {
    try {
      const g = new Chess(); g.loadPgn(b); const h = g.getHeaders(), ms = g.history({ verbose: true }); if (!ms.length) { ruins++; continue; }
      const cor: 'w' | 'b' = u && (h.Black ?? '').toLowerCase() === u ? 'b' : 'w'; const r = h.Result ?? '*';
      const lances: LanceSalvo[] = ms.map((m) => ({ san: m.san, uci: m.lan, fen: m.after, aluno: m.color === cor }));
      const data = /^\d{4}\.\d\d\.\d\d$/.test(h.UTCDate ?? h.Date ?? '') ? Date.parse((h.UTCDate ?? h.Date)!.replace(/\./g, '-') + 'T12:00:00') : Date.now(); const nome = (x?: string) => (x && x !== '?' ? x : 'Sem nome');
      const link = [h.Link, h.Site].find((x) => /^https:\/\//.test(x ?? '')); const id = 'i:' + (link ?? [h.White, h.Black, h.Date, ms.map((m) => m.san).join('')].join('|').slice(0, 300));
      partidas.push({ id, em: Date.now(), inicio: data, cor, nivel: 0, adaptavel: false, fenInicial: ms[0].before, lances, origem: 'importada', titulo: `${nome(h.White)} x ${nome(h.Black)}`, resultado: r === '1/2-1/2' ? 'e' : r === '*' ? '*' : (r === '1-0') === (cor === 'w') ? 'v' : 'd' });
    } catch { ruins++; }
  }
  return { partidas, ruins };
}
export async function buscarPartidas(site: 'lichess' | 'chesscom', usuario: string): Promise<Partida[]> {
  const u = encodeURIComponent(usuario.trim()); let pgn = '';
  if (site === 'lichess') { const r = await fetch(`https://lichess.org/api/games/user/${u}?max=15&perfType=blitz,rapid,classical`, { headers: { Accept: 'application/x-chess-pgn' } }); if (!r.ok) throw new Error(r.status === 404 ? 'Usuário não encontrado no Lichess.' : 'O Lichess não respondeu.'); pgn = await r.text(); }
  else { const r = await fetch(`https://api.chess.com/pub/player/${u.toLowerCase()}/games/archives`); if (!r.ok) throw new Error(r.status === 404 ? 'Usuário não encontrado no Chess.com.' : 'O Chess.com não respondeu.'); const meses: string[] = (await r.json()).archives ?? [];
    const todas: string[] = []; for (const m of meses.slice(-2).reverse()) { if (todas.length >= 15) break; const j = await (await fetch(m)).json(); todas.push(...(j.games as any[]).filter((x) => x.rules === 'chess' && x.pgn).map((x) => x.pgn as string).reverse()); } pgn = todas.slice(0, 15).join('\n\n'); }
  return lerPgn(pgn, usuario).partidas;
}
