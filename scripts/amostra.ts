// Mostra explicações do professor para erros reais: o 1º lance de cada exercício do Lichess é o erro que alguém cometeu.
import fs from 'node:fs'; import { motorNode } from './motor-node'; import { julgar } from '../src/nucleo/julgar'; import { sequencia } from '../src/nucleo/notacao';
const { lista } = JSON.parse(fs.readFileSync('public/dados/exercicios.json', 'utf8')); const m = motorNode();
const n = +(process.argv[2] ?? 12), passo = +(process.argv[3] ?? 397); const c: Record<string, number> = {}, t: Record<string, number> = {}; const t0 = Date.now();
const ps = lista.filter((p: any) => p[2].split(' ').length % 2 === 0 && p[3] < 1500);
for (let i = 0; i < n; i++) { const p = ps[(i * passo + 11) % ps.length]; const j = await julgar(m, p[1], p[2].split(' ')[0]);
  c[j.classe] = (c[j.classe] ?? 0) + 1; t[j.explicacao?.tema ?? '-'] = (t[j.explicacao?.tema ?? '-'] ?? 0) + 1;
  if (n <= 40) console.log(`\n[${p[1]}] ${sequencia(p[1], [j.jogado])} | ${j.classe} -${j.queda.toFixed(0)}\n  ${j.explicacao?.problema}\n  ${j.explicacao?.melhor}\n  dica: ${j.explicacao?.dicas[0]}`); }
console.log(c, t, 'ms/lance', Math.round((Date.now() - t0) / n)); process.exit(0);
