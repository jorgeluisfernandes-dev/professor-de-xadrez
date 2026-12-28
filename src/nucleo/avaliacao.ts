// Única fonte de cálculo de erro do aplicativo.
// Toda nota é sempre do ponto de vista de QUEM VAI JOGAR na posição avaliada.
export interface Nota { cp: number; mate: number | null }

export type Classe = 'melhor' | 'bom' | 'imprecisao' | 'erro' | 'capivarada';

export const LIMITES = { imprecisao: 10, erro: 20, capivarada: 30 };

/** Chance de vitória de 0 a 100. Mate vale 100 ou 0. */
export function chance(n: Nota): number {
  if (n.mate !== null) return n.mate > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * n.cp)) - 1);
}

/** Troca o ponto de vista (a nota do adversário vira a nota do jogador). */
export function inverter(n: Nota): Nota {
  return { cp: n.cp === 0 ? 0 : -n.cp, mate: n.mate === null ? null : -n.mate };
}

/** Nota em centipeões, com mate valendo um número extremo. Só para comparar. */
export function emCp(n: Nota): number {
  if (n.mate === null) return Math.max(-9000, Math.min(9000, n.cp));
  return n.mate > 0 ? 10000 - n.mate : -10000 - n.mate;
}

export interface Veredito { classe: Classe; queda: number; perdaCp: number; matePerdido: boolean }

/**
 * Compara o melhor lance com o lance jogado (notas do ponto de vista do jogador).
 * materialPerdido: peões perdidos na refutação, para não ignorar peça entregue em posição já ganha.
 */
export function classificar(melhor: Nota, jogado: Nota, materialPerdido = 0): Veredito {
  const antes = chance(melhor), depois = chance(jogado);
  const queda = Math.max(0, antes - depois);
  const perdaCp = Math.max(0, emCp(melhor) - emCp(jogado));
  const matePerdido = melhor.mate !== null && melhor.mate > 0 && !(jogado.mate !== null && jogado.mate > 0);
  let classe: Classe = queda >= LIMITES.capivarada ? 'capivarada' : queda >= LIMITES.erro ? 'erro'
    : queda >= LIMITES.imprecisao ? 'imprecisao' : queda >= 2 ? 'bom' : 'melhor';
  // Entregou peça, mas segue ganhando: continua sendo um erro que vale aprender.
  if ((classe === 'melhor' || classe === 'bom' || classe === 'imprecisao')
    && materialPerdido >= 3 && perdaCp >= 250 && depois > 50) classe = 'erro';
  // Deixar levar mate rápido, quando dava para evitar, é erro mesmo em posição ruim.
  const evitavel = jogado.mate !== null && jogado.mate < 0 && jogado.mate >= -3 && !(melhor.mate !== null && melhor.mate < 0);
  if (evitavel && classe !== 'capivarada') classe = 'erro';
  return { classe, queda, perdaCp, matePerdido };
}

/** Precisão da partida, de 0 a 100, a partir das quedas de cada lance. */
export function precisao(lances: { queda?: number; antes?: number }[]): number | null {
  // Posições já decididas não contam: nelas quase nenhum lance muda o resultado e a precisão ficaria alta sem mérito.
  const quedas = lances.filter((l) => l.queda !== undefined && (l.antes === undefined || (l.antes > 4 && l.antes < 96) || l.queda > 4)).map((l) => l.queda!);
  if (quedas.length < 4) return null;
  const nota = (q: number) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * q) - 3.1669));
  return Math.round(quedas.reduce((s, q) => s + nota(q), 0) / quedas.length);
}

/** Nota curta para a barra, no formato do Lichess: +1,3 · −0,8 · #3 (mate em 3 das brancas) · #−3. */
export function notaCurta(n: Nota): string {
  if (n.mate !== null) return `#${n.mate < 0 ? '−' : ''}${Math.abs(n.mate)}`;
  const c = Math.max(-9900, Math.min(9900, n.cp)) / 100, p = Math.abs(c) >= 10 ? Math.abs(c).toFixed(0) : Math.abs(c).toFixed(1).replace('.', ',');
  return p === '0,0' ? p : (c > 0 ? '+' : '−') + p;
}

export function textoNota(n: Nota): string {
  if (n.mate !== null) return n.mate > 0 ? `mate em ${n.mate}` : `leva mate em ${-n.mate}`;
  const p = (n.cp / 100).toFixed(1).replace('.', ',').replace('-', '−');
  return n.cp > 0 ? `+${p}` : p;
}
