import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { REPERTORIO } from '../src/nucleo/repertorio';
import { FINAIS, TRILHA, carregarExercicios, escolherExercicio, nivelDe, registrarExercicio, temaDoDia, chanceAcerto } from '../src/nucleo/curso';
import { agendar, diasAte, memoria, novoSrs } from '../src/nucleo/memoria';
import { classificar } from '../src/nucleo/avaliacao';
import { validarFen } from '../src/nucleo/posicao';
import { motorNode } from '../scripts/motor-node';
const motor = motorNode(); afterAll(() => motor.encerrar());
beforeAll(async () => { await carregarExercicios(fs.readFileSync('public/dados/exercicios.json', 'utf8')); });

describe('aberturas', () => {
  for (const l of REPERTORIO) it(l.nome, async () => {
    const g = new Chess(); const ls = l.lances.split(' ');
    for (const k of Object.keys(l.notas)) expect(+k).toBeLessThanOrEqual(ls.length);
    for (const [i, s] of ls.entries()) {
      const fen = g.fen(), doAluno = g.turn() === l.lado; const m = g.move(s);
      if (!doAluno) continue;
      expect(l.notas[i + 1], `${l.id}: falta nota no lance ${i + 1}`).toBeTruthy();
      const [a] = await motor.analisar(fen, { prof: 12 }); const [b] = await motor.analisar(fen, { prof: 12, somente: [m.lan] });
      const v = classificar(a, b); if (v.queda >= 8) console.log(l.id, i + 1, s, 'queda', v.queda.toFixed(0), a.cp, b.cp, a.uci);
      expect(v.queda, `${l.id} lance ${i + 1} ${s}`).toBeLessThan(12);
    }
  });
});
describe('finais', () => { for (const f of FINAIS) it(f.nome, async () => {
  expect(validarFen(f.fen)).toBeNull(); const [a] = await motor.analisar(f.fen, { prof: 24, tempo: 5000 });
  if (f.objetivo === 'v') expect(a.mate !== null ? a.mate : a.cp).toBeGreaterThan(a.mate !== null ? 0 : 300); else expect(Math.abs(a.cp)).toBeLessThan(120);
}); });
describe('curso', () => {
  it('todo módulo tem exercícios suficientes perto do nível do aluno', () => { for (const m of TRILHA) for (let i = 0; i < 20; i++) { const e = escolherExercicio(m)!; expect(e).toBeTruthy(); } });
  it('o primeiro módulo começa com exercícios acessíveis', () => { const v = Array.from({ length: 60 }, () => chanceAcerto(900, escolherExercicio(TRILHA[0])!.nivel)); const md = v.reduce((a, b) => a + b) / 60; expect(md).toBeGreaterThan(0.65); expect(md).toBeLessThan(0.85); });
  it('o nível sobe com acertos e desce com erros', () => {
    for (let i = 0; i < 15; i++) registrarExercicio('fork', { id: 'x' + i, nivel: 800 }, true, 1000, 0); const alto = nivelDe('fork').nivel; expect(alto).toBeGreaterThan(950);
    for (let i = 0; i < 15; i++) registrarExercicio('fork', { id: 'y' + i, nivel: 800 }, false, 1000, 0); expect(nivelDe('fork').nivel).toBeLessThan(alto);
  });
  it('o tema do dia segue as capivaradas das partidas', () => {
    for (let i = 0; i < 5; i++) memoria.salvar('cartoes', { id: 'c' + i, tipo: 'capivarada', fen: '', melhor: '', pv: [], refutacao: [], aceitos: [], problema: '', explicacao: '', tema: 'fork', criado: Date.now(), vezes: 1, srs: novoSrs() });
    expect(temaDoDia().modulo.id).toBe('fork');
  });
});
describe('revisão espaçada', () => {
  it('acertos afastam a revisão e erro traz de volta', () => {
    let c = novoSrs(), agora = new Date('2026-01-01T10:00:00'); const d: number[] = [];
    for (let i = 0; i < 5; i++) { c = agendar(c, 'bom', agora); d.push(diasAte(c, agora)); agora = new Date(c.due); }
    for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThan(d[i - 1]); expect(d[0]).toBeGreaterThanOrEqual(1);
    expect(diasAte(agendar(c, 'errei', agora), agora)).toBeLessThan(d[4]);
    c = JSON.parse(JSON.stringify(c)); expect(diasAte(agendar(c, 'bom', agora), agora)).toBeGreaterThan(d[3]); // sobrevive à cópia em arquivo
  });
});
describe('cópia', () => {
  it('juntar dois aparelhos não perde nada e respeita remoções', () => {
    memoria.apagarTudo(); const base = { tipo: 'capivarada' as const, fen: 'f', melhor: '', pv: [], refutacao: [], aceitos: [], problema: '', explicacao: '', tema: 'pin', criado: 1, vezes: 1, srs: novoSrs() };
    memoria.salvar('cartoes', { id: 'a', ...base }); memoria.salvar('cartoes', { id: 'b', ...base }); const aparelho1 = memoria.exportar();
    memoria.apagarTudo(); memoria.salvar('cartoes', { id: 'c', ...base }); expect(memoria.importar(aparelho1).novos).toBe(2); expect(memoria.todos('cartoes').length).toBe(3);
    memoria.remover('cartoes', 'a'); expect(memoria.importar(aparelho1).atualizados).toBe(0); expect(memoria.todos('cartoes').length).toBe(2);
    expect(() => memoria.importar('{"x":1}')).toThrow(); expect(() => memoria.importar('oi')).toThrow();
  });
});
