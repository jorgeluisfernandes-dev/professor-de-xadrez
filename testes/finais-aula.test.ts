import { expect, it } from 'vitest';
import { lerCurso } from '../src/nucleo/aulas';
const curso = (objetivo?: unknown) => ({ app: 'professor-de-xadrez', tipo: 'curso', versao: 3, curso: { id: 't', nome: 'Teste', modulos: [{ id: 'f', nome: 'Finais', aulas: [{ id: 'a', nome: 'Rei e peão', intro: ['Oi'], posicoes: [{ id: '1', nome: 'Oposição', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', lances: ['e6d6'], ideia: 'i', quadro: 'q', objetivo, opcoes: [{ lance: 'e6d6', grau: 'otimo', texto: 't' }] }] }] }] } });
it('aceita o objetivo de um final e recusa valores estranhos', () => {
  for (const x of ['v', 'e', undefined]) expect(lerCurso(curso(x)).modulos[0].aulas[0].posicoes[0].objetivo).toBe(x);
  expect(() => lerCurso(curso('talvez'))).toThrow(/com defeito/);
});
