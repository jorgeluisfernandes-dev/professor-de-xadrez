import { afterAll, describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { chance, classificar, inverter } from '../src/nucleo/avaliacao';
import { motorNode } from '../scripts/motor-node';
import { validarFen } from '../src/nucleo/posicao';
import { julgar } from '../src/nucleo/julgar';
import { explicar, saldo } from '../src/nucleo/professor';
import { san, sequencia, falarTexto } from '../src/nucleo/notacao';
const motor = motorNode(); afterAll(() => motor.encerrar());
const jogar = (ls: string[], fen?: string) => { const g = new Chess(fen); ls.forEach((l) => g.move(l)); return g; };
const uci = (fen: string, s: string) => new Chess(fen).move(s).lan;
/** Troca as cores: o mesmo erro, de pretas. */
function espelhar(fen: string) { const [p, v, r] = fen.split(' ');
  const t = (x: string) => x.replace(/[a-z]/gi, (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));
  return [p.split('/').reverse().map(t).join('/'), v === 'w' ? 'b' : 'w', r === '-' ? '-' : [...t(r)].sort().join(''), '-', '0', '1'].join(' '); }
const esp = (u: string) => u.replace(/\d/g, (d) => String(9 - +d));

describe('cálculo de erro (problemas 1 e 3 da auditoria)', () => {
  it('chance de vitória', () => { expect(chance({ cp: 0, mate: null })).toBe(50); expect(chance({ cp: 0, mate: 2 })).toBe(100); expect(chance({ cp: 0, mate: -1 })).toBe(0); });
  it('manter vantagem não é erro; perdê-la é', () => {
    expect(classificar({ cp: 500, mate: null }, { cp: 500, mate: null }).classe).toBe('melhor');
    expect(classificar({ cp: 50, mate: null }, { cp: -400, mate: null }).classe).toBe('capivarada');
    expect(inverter({ cp: 30, mate: -2 })).toEqual({ cp: -30, mate: 2 });
  });
  it('a) 1.e4 e5 2.Dh5 Cc6 3.Dg6 entrega a dama, com as duas cores', async () => {
    const f1 = new Chess().fen(), f3 = jogar(['e4', 'e5', 'Qh5', 'Nc6']).fen();
    expect(['melhor', 'bom']).toContain((await julgar(motor, f1, 'e2e4')).classe);
    for (const [f, u] of [[f3, 'h5g6'], [espelhar(f3), esp('h5g6')]]) {
      const j = await julgar(motor, f, u); expect(j.classe).toBe('capivarada'); expect(j.explicacao!.tema).toBe('hangingPiece'); expect(j.explicacao!.problema).toContain('dama');
    }
  });
  it('b) quatro lances do próprio motor em posição ganha não geram erro', async () => {
    for (const ini of ['4k3/pppp1ppp/8/8/8/8/PPPPPPPP/R3K2R w KQ - 0 1', espelhar('4k3/pppp1ppp/8/8/8/8/PPPPPPPP/R3K2R w KQ - 0 1')]) {
      const g = new Chess(ini);
      for (let i = 0; i < 4; i++) { const u = (await motor.analisar(g.fen(), { prof: 12 }))[0].uci; expect(['melhor', 'bom']).toContain((await julgar(motor, g.fen(), u)).classe); g.move(u); g.move((await motor.analisar(g.fen(), { prof: 8 }))[0].uci); }
    }
  });
  it('c) 1.f3 e5 2.g4 permite mate, com as duas cores', async () => {
    const f = jogar(['f3', 'e5']).fen();
    for (const [x, u] of [[f, 'g2g4'], [espelhar(f), esp('g2g4')]]) { const j = await julgar(motor, x, u); expect(j.classe).toBe('capivarada'); expect(j.explicacao!.tema).toBe('mateSofrido'); }
  });
  it('entregar peça em posição ganha ainda é erro', () => { expect(classificar({ cp: 1500, mate: null }, { cp: 900, mate: null }, 5).classe).toBe('erro'); });
});
describe('motor (problema 2 da auditoria)', () => {
  it('d) posição de mate e afogamento respondem na hora e a fila continua', async () => {
    const mate = jogar(['f3', 'e5', 'g4', 'Qh4#']).fen();
    expect(await motor.analisar(mate)).toEqual([]); expect(await motor.analisar('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toEqual([]);
    expect((await motor.analisar(new Chess().fen(), { prof: 8 })).length).toBe(1);
  });
  it('mate e empate no próprio lance', async () => {
    expect((await julgar(motor, jogar(['f3', 'e5', 'g4']).fen(), 'd8h4')).classe).toBe('melhor');
    const j = await julgar(motor, '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', 'g5g6'); expect(j.classe).toBe('capivarada'); // afoga em posição ganha
  });
});
describe('posições coladas', () => {
  it('recusa posição ilegal antes de chegar ao motor', () => {
    expect(validarFen('7k/8/5QK1/8/8/8/8/8 w - - 0 1')).toMatch(/xeque/); expect(validarFen('lixo')).toBeTruthy(); expect(validarFen(new Chess().fen())).toBeNull();
  });
});
describe('explicações', () => {
  it('garfo confirmado pela sequência', () => {
    const fen = 'r3k3/8/8/3N4/8/8/8/4K3 w q - 0 1', u = uci(fen, 'Nc7+');
    const e = explicar({ fen, jogado: 'e1e2', melhorNota: { cp: 500, mate: null }, melhorPv: [u, 'e8d7', 'c7a8'], jogadoNota: { cp: 0, mate: null }, jogadoPv: ['e1e2', 'a8a1'] });
    expect(e.melhor).toContain('garfo'); expect(e.dicas[2]).toBe('Leve o cavalo para c7.');
  });
  it('saldo só conta em posição calma', () => { expect(saldo('4k3/8/3p4/4p3/3Q4/8/8/4K3 w - - 0 1', ['d4e5', 'd6e5'], 'w').saldo).toBe(-8); });
  it('notação em português', () => { expect(san('Nf3')).toBe('Cf3'); expect(san('Rxe8+')).toBe('Txe8+'); expect(san('Kb1')).toBe('Rb1'); expect(sequencia(new Chess().fen(), ['e2e4', 'e7e5', 'g1f3'])).toBe('1. e4 e5 2. Cf3'); expect(falarTexto('1. Cf3 captura')).toContain('cavalo f3'); });
});

describe('barra de avaliação', () => {
  it('escreve a nota curta no formato do Lichess', async () => {
    const { notaCurta } = await import('../src/nucleo/avaliacao');
    expect([130, -80, 0, 4, 1240].map((cp) => notaCurta({ cp, mate: null }))).toEqual(['+1,3', '−0,8', '0,0', '0,0', '+12']);
    expect([3, -2].map((mate) => notaCurta({ cp: 0, mate }))).toEqual(['#3', '#−2']);
  });
});
