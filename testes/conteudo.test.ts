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

describe('arquivo de curso', () => {
  const base = () => ({ app: 'professor-de-xadrez', tipo: 'curso', versao: 1, curso: { id: 'exemplo', nome: 'Curso de exemplo', modulos: [{ id: 'm1', nome: 'Módulo', aulas: [{ id: 'a1', nome: 'Aula', resumo: 'r', intro: ['Olá'], posicoes: [{ id: '1', nome: 'Última fileira', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', lances: ['a1a8'], ideia: 'Veja {Ra8#}', quadro: 'q' }] }] }] } });
  it('abre, atualiza sem perder progresso e sobrevive ao apagar tudo', async () => {
    const { abrirArquivo, cursos, textoAula } = await import('../src/nucleo/aulas'); const { memoria } = await import('../src/nucleo/memoria');
    expect(abrirArquivo(JSON.stringify(base()))).toContain('pronto, com 1 aula'); expect(abrirArquivo(JSON.stringify(base()))).toContain('atualizado');
    expect(cursos()).toHaveLength(1); expect(memoria.prefs.cursoAberto).toBe('curso:exemplo'); expect(memoria.prefs.id).toBe('prefs'); expect(textoAula('{Ra8#}')).toBe('Ta8#');
    const copia = memoria.exportar(); memoria.apagarTudo(); expect(cursos()).toHaveLength(1); memoria.remover('prefs', 'curso:exemplo'); expect(cursos()).toHaveLength(0);
    expect(abrirArquivo(JSON.stringify(base()))).toContain('pronto'); expect(JSON.parse(copia).dados.prefs.some((x: any) => x.id === 'curso:exemplo')).toBe(true); memoria.apagarTudo(); memoria.remover('prefs', 'curso:exemplo');
  });
  it('aceita solução que termina com a resposta do adversário', async () => {
    const { lerCurso } = await import('../src/nucleo/aulas'); const j = base(); Object.assign(j.curso.modulos[0].aulas[0].posicoes[0], { fen: '4rk2/8/8/8/2Q5/6K1/8/8 b - - 0 1', lances: ['e8e3', 'g3f4'] }); expect(lerCurso(j).modulos[0].aulas).toHaveLength(1);
    const k = base(); k.curso.modulos[0].aulas[0].posicoes[0].lances = []; expect(() => lerCurso(k)).toThrow('posição 1');
  });
  it('recusa arquivo com defeito sem guardar nada', async () => {
    const { abrirArquivo, cursos } = await import('../src/nucleo/aulas'); const ruim = (f: (j: any) => void) => { const j = base(); f(j); return () => abrirArquivo(JSON.stringify(j)); };
    expect(ruim((j) => { j.curso.modulos[0].aulas[0].posicoes[0].lances = ['a1b2']; })).toThrow('posição 1'); expect(ruim((j) => { j.curso.modulos[0].aulas[0].posicoes[0].fen = 'x'; })).toThrow('posição 1');
    expect(ruim((j) => { j.versao = 9; })).toThrow('mais nova'); expect(ruim((j) => { delete j.curso.modulos; })).toThrow('incompleto'); expect(() => abrirArquivo('oi')).toThrow('não é uma cópia'); expect(cursos()).toHaveLength(0);
  });
  describe('exercícios de escolha', () => {
    const escolha = () => ({ id: '1', nome: 'Centro', abertura: 'Abertura de exemplo', ponto: 'Centro', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', chegada: ['e2e4', 'e7e5'], lances: ['g1f3', 'b8c6'], ideia: 'i', quadro: 'q',
      opcoes: [{ lance: 'g1f3', grau: 'otimo', texto: 'Ataca {Nf3}', linha: ['g1f3', 'b8c6'] }, { lance: 'b1c3', grau: 'bom', texto: 'b' }, { lance: 'd1h5', grau: 'fraco', texto: 'f' }] });
    const curso = (...ps: any[]) => { const j: any = base(); j.versao = 2; j.curso.modulos[0].aulas[0].posicoes = ps; return j; };
    it('aceita o formato novo e recusa grau, linha ou chegada que não fecham', async () => {
      const { lerCurso } = await import('../src/nucleo/aulas'); expect(lerCurso(curso(escolha())).modulos).toHaveLength(1);
      const ruim = (f: (p: any) => void) => () => { const p = escolha(); f(p); lerCurso(curso(p)); };
      expect(ruim((p) => { p.opcoes[1].grau = 'médio'; })).toThrow('posição 1'); expect(ruim((p) => { p.opcoes[0].grau = 'bom'; })).toThrow('posição 1'); expect(ruim((p) => { p.chegada = ['e2e4', 'c7c5']; })).toThrow('posição 1');
      expect(ruim((p) => { p.opcoes[1].linha = ['g1f3']; })).toThrow('posição 1'); expect(ruim((p) => { p.opcoes[2].lance = 'd1h6'; })).toThrow('posição 1');
    });
    it('ótimo resolve, bom volta em três dias, fraco volta amanhã, e estilo nunca é erro', async () => {
      const { guardarEscolha, situacao, pontoFraco, serieDoPonto, posicaoAtual } = await import('../src/nucleo/escolha'); const { abrirArquivo, cursos } = await import('../src/nucleo/aulas'); const { memoria, diasAte, novoId } = await import('../src/nucleo/memoria');
      memoria.apagarTudo(); abrirArquivo(JSON.stringify(curso(...['1', '2', '3', '4'].map((id) => ({ ...escolha(), id }))))); const mod = cursos()[0].modulos[0], a = mod.aulas[0], p = a.posicoes[0] as any;
      const fez = (id: string, grau: 'otimo' | 'bom' | 'fraco') => { memoria.salvar('tentativas', { id: novoId(), tipo: 'aula', ref: `a1:${id}`, tema: 'aula', ok: grau !== 'fraco', ms: 1, dicas: 0, grau }); return guardarEscolha(p, `a1:${id}`, grau); };
      expect(fez('1', 'otimo')).toBeUndefined(); expect(fez('2', 'bom')).toContain('3 dias'); expect(pontoFraco(mod)).toBeNull(); expect(fez('3', 'fraco')).toContain('amanhã');
      expect(memoria.um('cartoes', 'e:aula:a1:1')).toBeUndefined(); expect(diasAte(memoria.um('cartoes', 'e:aula:a1:2')!.srs)).toBe(3); expect(diasAte(memoria.um('cartoes', 'e:aula:a1:3')!.srs)).toBe(1);
      expect(situacao(a)).toEqual(['feita', 'boa', 'tentada', 'nova']); expect(pontoFraco(mod)).toEqual({ ponto: 'Centro', vistas: 3, dificeis: 2 }); expect(serieDoPonto(mod, 'Centro').map((x) => x.p.id)).toEqual(['3', '2', '4', '1']);
      expect(guardarEscolha({ ...p, estilo: true }, 'a1:4', 'fraco')).toBeUndefined(); expect(memoria.um('cartoes', 'e:aula:a1:4')).toBeUndefined(); expect(posicaoAtual('e:aula:a1:2', { ...p, nome: 'velha' }).nome).toBe('Centro');
      memoria.salvar('tentativas', { id: novoId(), tipo: 'revisao', ref: 'e:aula:a1:3', tema: 'aberturas', ok: true, ms: 1, dicas: 0, grau: 'otimo' }); expect(situacao(a)[2]).toBe('feita');
      memoria.apagarTudo(); cursos().forEach((c) => memoria.remover('prefs', c.id));
    });
  });
});
