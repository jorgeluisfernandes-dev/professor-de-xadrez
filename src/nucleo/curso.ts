import type { Tentativa } from './memoria';
import { hoje, memoria, novoId, vencido } from './memoria';

export interface Exercicio { id: string; fen: string; lances: string[]; nivel: number; temas: string[] }
export interface Modulo { id: string; nome: string; temas: string[]; meta: number; aula: string[] }

export const NOME_TEMA: Record<string, string> = {
  hangingPiece: 'Peça sem defesa', mateIn1: 'Mate em 1', mateIn2: 'Mate em 2', mateIn3: 'Mate em 3', fork: 'Garfo', pin: 'Cravada', skewer: 'Espeto',
  backRankMate: 'Mate na última fileira', discoveredAttack: 'Ataque descoberto', finais: 'Finais', trappedPiece: 'Peça presa', defesa: 'Defesa', desvio: 'Tirar o defensor', promocao: 'Peão passado',
  mateSofrido: 'Mate sofrido', combinacao: 'Combinação do adversário', posicional: 'Plano e posição', chancePerdida: 'Chance perdida', mateSacrificio: 'Exercício de aula', aula: 'Exercício de aula', aberturas: 'Aberturas', estrategia: 'Estratégia',
};
// Trilha do curso: do que mais decide partidas entre 800 e 1000 ao que vem depois.
export const TRILHA: Modulo[] = [
  { id: 'hangingPiece', nome: 'Peças sem defesa', temas: ['hangingPiece'], meta: 1050, aula: ['Entre 800 e 1000, a maioria das partidas é decidida por peças deixadas de graça.', 'Antes de cada lance, faça duas perguntas: qual peça dele está sem defesa? E qual das minhas ficaria sem defesa depois do meu lance?', 'Conte atacantes e defensores. Se há mais atacantes, a peça está em perigo.'] },
  { id: 'mateIn1', nome: 'Mate em 1', temas: ['mateIn1'], meta: 1050, aula: ['Olhe primeiro para todos os xeques.', 'Para cada xeque, confira três saídas do rei: fugir, bloquear ou capturar quem dá xeque. Se nenhuma existe, é mate.', 'Treinar mate em 1 também ensina a ver o mate que ameaçam contra você.'] },
  { id: 'fork', nome: 'Garfo', temas: ['fork'], meta: 1100, aula: ['Garfo é uma peça que ataca duas ao mesmo tempo. O adversário só salva uma.', 'O cavalo é o especialista: procure casas de onde ele dê xeque e ataque a dama ou a torre.', 'Rei e dama também fazem garfos, e até um peão pode atacar duas peças.'] },
  { id: 'backRankMate', nome: 'Mate na última fileira', temas: ['backRankMate'], meta: 1100, aula: ['Rei atrás dos próprios peões, sem casa de fuga: uma torre ou dama na última fileira dá mate.', 'Para atacar: conte quem defende aquela fileira e troque ou desvie esse defensor.', 'Para se defender: abra uma janela para o rei com h3 ou h6 quando houver tempo.'] },
  { id: 'pin', nome: 'Cravada', temas: ['pin'], meta: 1150, aula: ['Uma peça cravada não pode sair, porque atrás dela há algo mais valioso.', 'Se atrás está o rei, a peça realmente não pode se mover.', 'Achou uma cravada? Ataque de novo a peça cravada, de preferência com um peão.'] },
  { id: 'mateIn2', nome: 'Mate em 2', temas: ['mateIn2'], meta: 1200, aula: ['O primeiro lance costuma ser um xeque que tira as opções do rei.', 'Imagine a resposta do adversário e procure o mate em 1 na posição seguinte.', 'Sacrifícios são comuns: material não importa quando há mate.'] },
  { id: 'skewer', nome: 'Espeto', temas: ['skewer'], meta: 1200, aula: ['O espeto é a cravada ao contrário: a peça mais valiosa está na frente e precisa sair.', 'Quando ela sai, você captura a que estava atrás.', 'Procure rei e torre, ou dama e torre, na mesma linha.'] },
  { id: 'finais', nome: 'Finais', temas: ['pawnEndgame', 'rookEndgame'], meta: 1200, aula: ['No final, o rei vira peça de ataque: leve-o ao centro.', 'Peões passados precisam avançar; torres trabalham melhor atrás deles.', 'Complete este módulo jogando os finais práticos contra o computador.'] },
  { id: 'discoveredAttack', nome: 'Ataque descoberto', temas: ['discoveredAttack'], meta: 1250, aula: ['Uma peça sai da frente e revela o ataque de outra que estava atrás.', 'A peça que se move ganha um lance grátis: pode capturar ou dar xeque.', 'Procure suas torres, bispos e dama que estão "tampados" por uma peça sua.'] },
  { id: 'desvio', nome: 'Tirar o defensor', temas: ['deflection', 'attraction', 'capturingDefender'], meta: 1300, aula: ['Muitas vezes o alvo só tem um defensor. Elimine, atraia ou desvie esse defensor.', 'Pergunte: o que esta peça está segurando? E se ela não estivesse ali?'] },
  { id: 'trappedPiece', nome: 'Peça presa', temas: ['trappedPiece'], meta: 1300, aula: ['Uma peça sem casas seguras está perdida, mesmo sem ser atacada agora.', 'Damas e bispos que entram cedo no campo adversário são os que mais caem nessa.'] },
  { id: 'defesa', nome: 'Defesa', temas: ['defensiveMove'], meta: 1350, aula: ['Achar o único lance que salva a posição também é habilidade.', 'Liste as ameaças do adversário e procure um lance que resolva todas, de preferência com contra-ataque.'] },
];
export const moduloDe = (tema: string) => TRILHA.find((m) => m.id === tema || m.temas.includes(tema));

let banco: Exercicio[] = [];
export async function carregarExercicios(texto?: string) {
  if (banco.length) return banco;
  const j = texto ? JSON.parse(texto) : await (await fetch(new URL('dados/exercicios.json', document.baseURI))).json();
  banco = j.lista.map((x: any) => ({ id: x[0], fen: x[1], lances: x[2].split(' '), nivel: x[3], temas: x[4].map((i: number) => j.temas[i]) }));
  return banco;
}

// ---- Nível por tema -----------------------------------------------------------
const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export function nivelDe(tema: string): { nivel: number; n: number; certos: number } {
  const t = memoria.um('niveis', tema); if (t) return t;
  const outros = memoria.todos('niveis').filter((x) => x.n >= 5);
  return { nivel: outros.length ? Math.round(media(outros.map((x) => x.nivel))) : memoria.prefs.nivelInicial, n: 0, certos: 0 };
}
export const nivelGeral = () => { const v = memoria.todos('niveis').filter((x) => x.n >= 3); return v.length ? Math.round(media(v.map((x) => x.nivel))) : memoria.prefs.nivelInicial; };
/** Chance de acertar um exercício (fórmula de rating). */
export const chanceAcerto = (aluno: number, exercicio: number) => 1 / (1 + 10 ** ((exercicio - aluno) / 400));

export function registrarExercicio(tema: string, ex: { id: string; nivel: number }, ok: boolean, ms: number, dicas: number) {
  const a = nivelDe(tema), k = a.n < 10 ? 48 : a.n < 30 ? 28 : 18; const valor = ok ? (dicas ? 0.5 : 1) : 0;
  const nivel = Math.round(Math.max(400, Math.min(2400, a.nivel + k * (valor - chanceAcerto(a.nivel, ex.nivel)))));
  memoria.salvar('niveis', { id: tema, nivel, n: a.n + 1, certos: a.certos + (ok && !dicas ? 1 : 0) });
  memoria.salvar('tentativas', { id: novoId(), tipo: 'exercicio', ref: ex.id, tema, ok: ok && !dicas, ms, dicas });
  return nivel - a.nivel;
}

/** Escolhe um exercício com cerca de 75% de chance de acerto, ainda não visto há pouco tempo. */
export function escolherExercicio(modulo: Modulo, evitar: Set<string> = new Set(), sorteio = Math.random): Exercicio | null {
  const alvo = nivelDe(modulo.id).nivel - 190; const vistos = new Map<string, number>();
  for (const t of memoria.todos('tentativas')) if (t.tipo === 'exercicio') vistos.set(t.ref, Math.max(vistos.get(t.ref) ?? 0, t.em));
  const mates = modulo.temas.some((t) => /mate/i.test(t));
  const mesAtras = Date.now() - 45 * 864e5;
  const cand = banco.filter((e) => e.temas.some((t) => modulo.temas.includes(t)) && !evitar.has(e.id) && (vistos.get(e.id) ?? 0) < mesAtras);
  if (!cand.length) return null;
  // Em temas que não são de mate, o exercício deve mostrar o tema, e não um mate que aparece junto.
  const limpos = mates ? cand : cand.filter((e) => !e.temas.some((t) => t.startsWith('mateIn'))); const base = limpos.length >= 5 ? limpos : cand;
  for (const faixa of [60, 120, 220, 400, 3000]) { const c = base.filter((e) => Math.abs(e.nivel - alvo) <= faixa); if (c.length >= 5 || faixa === 3000) return c[Math.floor(sorteio() * c.length)] ?? null; }
  return null;
}

export type Estado = 'concluido' | 'atual' | 'aberto';
export function estadoTrilha(): { modulo: Modulo; nivel: number; n: number; certos: number; estado: Estado; progresso: number }[] {
  let atual = false;
  return TRILHA.map((modulo) => {
    const x = nivelDe(modulo.id); const feito = x.n >= 15 && x.nivel >= modulo.meta;
    const estado: Estado = feito ? 'concluido' : atual ? 'aberto' : 'atual'; if (!feito) atual = true;
    const piso = Math.min(memoria.prefs.nivelInicial - 100, x.nivel); const p = x.n === 0 ? 0 : Math.min(1, (x.nivel - piso) / (modulo.meta - piso)) * 0.6 + Math.min(1, x.n / 15) * 0.4;
    return { modulo, ...x, estado, progresso: feito ? 1 : Math.min(0.99, p) };
  });
}

/** Escolhe o tema do dia e diz por quê: primeiro o que mais custou nas partidas, depois a trilha. */
export function temaDoDia(): { modulo: Modulo; motivo: string } {
  const limite = Date.now() - 30 * 864e5; const custo = new Map<string, number>(); let total = 0;
  for (const c of memoria.todos('cartoes')) if (c.tipo === 'capivarada' && c.criado > limite) {
    const m = c.tema === 'mateSofrido' ? TRILHA[1] : moduloDe(c.tema); total++; if (m) custo.set(m.id, (custo.get(m.id) ?? 0) + 1);
  }
  const trilha = estadoTrilha();
  const pior = [...custo].filter(([id]) => trilha.find((t) => t.modulo.id === id)!.estado !== 'concluido').sort((a, b) => b[1] - a[1])[0];
  if (pior && total >= 4 && pior[1] >= 3 && pior[1] / total >= 0.3) return { modulo: moduloDe(pior[0])!, motivo: `Nos últimos 30 dias, ${pior[1]} dos seus ${total} erros graves foram deste tipo.` };
  const m = trilha.find((t) => t.estado === 'atual') ?? trilha.reduce((a, b) => (a.nivel - a.modulo.meta < b.nivel - b.modulo.meta ? a : b));
  return { modulo: m.modulo, motivo: m.n ? 'Você ainda está dominando este tema.' : 'É o próximo tema da sua trilha.' };
}

export const META_EXERCICIOS = 8, MAX_REVISOES = 12;
export const cartoesVencidos = () => memoria.todos('cartoes').filter((c) => vencido(c.srs)).sort((a, b) => +new Date(a.srs.due) - +new Date(b.srs.due));
export const aberturasVencidas = () => memoria.todos('aberturas').filter((a) => vencido(a.srs));
export function feitoHoje() {
  const d = hoje(); const t = memoria.todos('tentativas').filter((x: Tentativa) => hoje(x.em) === d);
  return { exercicios: t.filter((x) => x.tipo === 'exercicio').length, revisoes: t.filter((x) => x.tipo === 'revisao').length, aberturas: t.filter((x) => x.tipo === 'abertura').length,
    partidas: memoria.todos('partidas').filter((p) => p.origem === 'app' && p.resultado !== '*' && hoje(p.em) === d).length };
}
export function sequenciaDias(): number {
  const dias = new Set([...memoria.todos('tentativas').map((t) => hoje(t.em)), ...memoria.todos('partidas').filter((p) => p.origem === 'app').map((p) => hoje(p.inicio))]);
  let n = 0; const d = new Date(); if (!dias.has(hoje(+d))) d.setDate(d.getDate() - 1); while (dias.has(hoje(+d))) { n++; d.setDate(d.getDate() - 1); } return n;
}

export const FINAIS = [
  { id: 'dama', nome: 'Rei e dama contra rei', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', objetivo: 'v' as const, dica: 'Use a dama para encolher o espaço do rei e traga o seu rei para ajudar. Cuidado para não afogar.' },
  { id: 'duas-torres', nome: 'Duas torres contra rei', fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', objetivo: 'v' as const, dica: 'As torres se revezam, uma fileira por vez, como uma escada.' },
  { id: 'torre', nome: 'Rei e torre contra rei', fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', objetivo: 'v' as const, dica: 'A torre corta o rei numa linha; o seu rei toma a oposição e o empurra para a borda.' },
  { id: 'peao-ganha', nome: 'Rei e peão: ganhar', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', objetivo: 'v' as const, dica: 'Com o rei na frente do peão, na sexta fileira, a vitória é sua. Leve o rei para o lado e abra caminho.' },
  { id: 'peao-empata', nome: 'Rei contra rei e peão: empatar', fen: '4k3/8/8/4KP2/8/8/8/8 b - - 0 1', objetivo: 'e' as const, dica: 'Fique na frente do peão e recue sempre em linha reta, para poder tomar a oposição.' },
  { id: 'peoes', nome: 'Peão passado distante', fen: '8/5ppp/4k3/8/P7/4K3/5PPP/8 w - - 0 1', objetivo: 'v' as const, dica: 'Use o peão da ala da dama como isca: quando o rei adversário for buscá-lo, o seu rei captura os peões do outro lado.' },
];
