import { Chess, validateFen } from 'chess.js';
/** Devolve null se a posição pode ser usada, ou o motivo em português. */
export function validarFen(fen: string): string | null {
  const v = validateFen(fen.trim()); if (!v.ok) return 'A posição (FEN) não está escrita corretamente.';
  try {
    const g = new Chess(fen.trim()); const p = g.fen().split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-';
    if (new Chess(p.join(' ')).isCheck()) return 'Posição impossível: quem não está na vez está em xeque.';
    if (g.isGameOver()) return 'Esta posição já está encerrada.';
  } catch { return 'A posição não é válida.'; }
  return null;
}
/** Identidade da posição, sem os contadores de lances. */
export const chave = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
