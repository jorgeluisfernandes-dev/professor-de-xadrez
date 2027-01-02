import { describe, expect, it } from 'vitest';
import { conferirCasas, peaoQueDefende, tambemFraca, textoCasas } from '../src/nucleo/casas';
import { lerCurso } from '../src/nucleo/aulas';

const fen = 'r4rk1/pp2bppp/3p1n2/4pP2/2q1P3/2N1B3/PPP3PP/R3QRK1 w - - 0 1', p = { id: '1', nome: 'n', fen, lances: [], casas: ['d5'], ideia: 'i', quadro: 'q' };
describe('marcar casas', () => {
  it('sabe quais casas um peão ainda defende', () => {
    expect(peaoQueDefende(fen, 'd5')).toBeNull(); expect(peaoQueDefende(fen, 'e6')).toBe('f7'); expect(peaoQueDefende(fen, 'c6')).toBe('b7'); expect(tambemFraca(fen, 'd5')).toBe(true); expect(tambemFraca(fen, 'd1')).toBe(false);
  });
  it('dá o grau pela primeira conferência e explica sem entregar o que falta', () => {
    expect(conferirCasas(p, ['d5']).grau).toBe('otimo'); expect(conferirCasas(p, ['d5', 'e6']).grau).toBe('bom'); expect(conferirCasas(p, ['e6']).grau).toBe('fraco');
    const t = textoCasas(fen, conferirCasas(p, ['e6'])); expect(t).toContain('peão de f7'); expect(t).toContain('Falta marcar uma casa'); expect(t).not.toContain('d5');
  });
  it('o arquivo de curso aceita casas e recusa casa inexistente', () => {
    const j = (q: any) => ({ app: 'professor-de-xadrez', tipo: 'curso', versao: 3, curso: { id: 'x', nome: 'X', modulos: [{ id: 'm', nome: 'M', aulas: [{ id: 'a', nome: 'A', resumo: 'r', intro: ['i'], posicoes: [q] }] }] } });
    expect(lerCurso(j(p)).modulos).toHaveLength(1); expect(() => lerCurso(j({ ...p, casas: ['z9'] }))).toThrow('posição 1'); expect(() => lerCurso(j({ ...p, casas: [] }))).toThrow('posição 1');
  });
});
