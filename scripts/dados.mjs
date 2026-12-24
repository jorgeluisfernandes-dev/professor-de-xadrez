// Gera public/dados/*.json a partir das amostras do banco aberto do Lichess (CC0).
// Uso: node scripts/dados.mjs <pasta com a.json, b.json, eco_*.tsv> <pasta com os exercícios do projeto original>
import fs from 'node:fs'; import path from 'node:path'; import { Chess } from 'chess.js';
const [dir, orig] = process.argv.slice(2);
const T = ['mateIn1','mateIn2','mateIn3','backRankMate','hangingPiece','fork','pin','skewer','discoveredAttack','trappedPiece','deflection','attraction','capturingDefender','promotion','advancedPawn','pawnEndgame','rookEndgame','endgame','defensiveMove','sacrifice','exposedKing','quietMove'];
const todos = new Map(); let ruins = 0;
const junta = (id, fen, moves, rating, themes, alunoComeca = false) => {
  id = id.replace('lichess-', ''); if (todos.has(id)) return;
  if (rating > 2300) return; if (!(rating >= 350 && rating <= 2300) || moves.length < 1 || (moves.length % 2 === 0) === alunoComeca) { ruins++; return; }
  try { const g = new Chess(fen); for (const m of moves) g.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    if (themes.some((t) => t.startsWith('mate')) && !g.isCheckmate()) throw 0; } catch { ruins++; return; }
  // "Peça sem defesa" também quando o 1º lance do aluno captura uma peça solta, ou mais valiosa que quem captura, sem mate.
  if (!themes.includes('hangingPiece') && !themes.some((t) => /mate/i.test(t)) && moves.length <= (alunoComeca ? 3 : 4)) {
    const g = new Chess(fen); const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 }; if (!alunoComeca) g.move(moves[0]); const u = moves[alunoComeca ? 0 : 1], alvo = g.get(u.slice(2, 4)), eu = g.get(u.slice(0, 2));
    if (alvo && V[alvo.type] >= 3 && (!g.attackers(u.slice(2, 4), alvo.color).length || V[eu.type] < V[alvo.type])) themes = [...themes, 'hangingPiece'];
  }
  const ts = T.map((t, i) => themes.includes(t) ? i : -1).filter((i) => i >= 0); if (!ts.length) return;
  todos.set(id, [id, fen, moves.join(' '), rating, ts]);
};
for (const f of ['a.json', 'b.json']) for (const p of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) junta(p.id, p.fen, p.moves, p.rating, p.themes);
// Exercícios do projeto original (também do Lichess): já começam na vez do aluno, com número ímpar de lances.
const pasta = path.join(orig, 'fixtures/tactics');
for (const f of fs.readdirSync(pasta)) for (const c of JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8')).cases)
  if (c.rating && c.moves) junta(c.id, c.initialFen, c.moves.map((m) => m.uci), c.rating, c.tags ?? [], true);
const lista = [...todos.values()].sort((a, b) => a[3] - b[3]);
fs.writeFileSync('public/dados/exercicios.json', JSON.stringify({ temas: T, lista }));
const cont = T.map((t, i) => `${t}: ${lista.filter((p) => p[4].includes(i)).length} (<1300: ${lista.filter((p) => p[4].includes(i) && p[3] < 1300).length})`);
console.log('exercícios', lista.length, 'descartados', ruins, '\n' + cont.join('\n'));
const ab = []; const pos = {};
for (const l of 'abcde') for (const lin of fs.readFileSync(path.join(dir, `eco_${l}.tsv`), 'utf8').trim().split('\n').slice(1)) {
  const [eco, nome, pgn] = lin.split('\t'); const g = new Chess(); g.loadPgn(pgn); const h = g.history();
  ab.push([eco, nome, h.join(' ')]); pos[g.fen().split(' ').slice(0, 4).join(' ')] = ab.length - 1;
}
fs.writeFileSync('public/dados/aberturas.json', JSON.stringify({ lista: ab, pos }));
console.log('aberturas', ab.length, fs.statSync('public/dados/aberturas.json').size, fs.statSync('public/dados/exercicios.json').size);
