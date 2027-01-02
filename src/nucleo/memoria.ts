import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';
import type { Classe } from './avaliacao';
import type { Grau, PosicaoAula } from './aulas';

export interface Base { id: string; em: number; fora?: boolean } // em = última alteração
export interface LanceSalvo { san: string; uci: string; fen: string; aluno: boolean; classe?: Classe; queda?: number; antes?: number; melhor?: string; pv?: string[]; tema?: string; texto?: string }
export interface Partida extends Base { inicio: number; cor: 'w' | 'b'; nivel: number; adaptavel: boolean; fenInicial: string; lances: LanceSalvo[]; resultado: 'v' | 'd' | 'e' | '*'; motivo?: string; precisao?: number | null; origem: 'app' | 'importada'; titulo?: string }
export interface Cartao extends Base { tipo: 'capivarada' | 'exercicio'; fen: string; jogado?: string; melhor: string; pv: string[]; refutacao: string[]; aceitos: string[]; solucao?: string[]; problema: string; explicacao: string; tema: string; classe?: Classe; queda?: number; origem?: string; criado: number; vezes: number; srs: Card; escolha?: PosicaoAula }
export interface Tentativa extends Base { tipo: 'exercicio' | 'revisao' | 'abertura' | 'final' | 'aula'; ref: string; tema: string; ok: boolean; ms: number; dicas: number; grau?: Grau }
export interface NivelTema extends Base { nivel: number; n: number; certos: number }
export interface Abertura extends Base { srs: Card; vezes: number; erros: number }
export interface Prefs extends Base {
  letra: 'pequena' | 'normal' | 'grande'; tema: 'claro' | 'escuro'; tabuleiro: 'azul' | 'cinza' | 'verde' | 'madeira' | 'contraste'; barra: boolean; notacao: 'pt' | 'en';
  vozAuto: boolean; interromper: 'erros' | 'capivaradas' | 'nunca'; nivelAdversario: number; adaptavel: boolean; partidasAdaptadas: number;
  corPreferida: 'w' | 'b' | 'sorteio'; boasVindas: boolean; ultimaCopia: number; usuarioLichess: string; usuarioChesscom: string; som: boolean; nivelInicial: number; cursoAberto: string;
}
export const PREFS: Prefs = { id: 'prefs', em: 0, letra: 'normal', tema: 'claro', tabuleiro: 'azul', barra: true, notacao: 'pt', vozAuto: false, interromper: 'erros', nivelAdversario: 850, adaptavel: true, partidasAdaptadas: 0, corPreferida: 'sorteio', boasVindas: false, ultimaCopia: 0, usuarioLichess: '', usuarioChesscom: '', som: true, nivelInicial: 900, cursoAberto: '' };

const LOJAS = ['partidas', 'cartoes', 'tentativas', 'niveis', 'aberturas', 'prefs'] as const;
export type Loja = (typeof LOJAS)[number];
interface Tipos { partidas: Partida; cartoes: Cartao; tentativas: Tentativa; niveis: NivelTema; aberturas: Abertura; prefs: Prefs }

/** Memória do aluno: tudo em IndexedDB, com cópia viva em memória. */
class Memoria {
  private db: IDBDatabase | null = null; private dados = new Map<Loja, Map<string, Base>>(LOJAS.map((l) => [l, new Map()]));
  private ouvintes = new Set<() => void>(); versao = 0; soMemoria = false;

  async abrir() {
    try {
      this.db = await new Promise<IDBDatabase>((ok, falha) => {
        const r = indexedDB.open('professor-xadrez', 1);
        r.onupgradeneeded = () => LOJAS.forEach((l) => r.result.createObjectStore(l, { keyPath: 'id' }));
        r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); r.onblocked = () => falha(new Error('bloqueado'));
      });
      await Promise.all(LOJAS.map((l) => new Promise<void>((ok, falha) => {
        const r = this.db!.transaction(l).objectStore(l).getAll(); r.onerror = () => falha(r.error);
        r.onsuccess = () => { for (const x of r.result) this.dados.get(l)!.set(x.id, x); ok(); };
      })));
      void navigator.storage?.persist?.().catch(() => {});
    } catch (e) { console.error('IndexedDB indisponível', e); this.soMemoria = true; }
  }
  ouvir = (f: () => void) => { this.ouvintes.add(f); return () => { this.ouvintes.delete(f); }; };
  private avisar() { this.versao++; this.ouvintes.forEach((f) => f()); }
  um<L extends Loja>(l: L, id: string): Tipos[L] | undefined { const x = this.dados.get(l)!.get(id); return x && !x.fora ? (x as Tipos[L]) : undefined; }
  todos<L extends Loja>(l: L): Tipos[L][] { return [...this.dados.get(l)!.values()].filter((x) => !x.fora) as Tipos[L][]; }
  salvar<L extends Loja>(l: L, x: Omit<Tipos[L], 'em'> & { em?: number }) { this.gravar(l, { ...x, em: Date.now() } as Base); this.avisar(); }
  remover(l: Loja, id: string) { const x = this.dados.get(l)!.get(id); if (x) { this.gravar(l, { ...x, fora: true, em: Date.now() }); this.avisar(); } }
  private gravar(l: Loja, x: Base) {
    this.dados.get(l)!.set(x.id, x); if (!this.db) return;
    try { this.db.transaction(l, 'readwrite').objectStore(l).put(x); } catch (e) { console.error('Falha ao gravar', e); }
  }
  get prefs(): Prefs { const p = { ...PREFS, ...(this.dados.get('prefs')!.get('prefs') as Prefs | undefined) }; if ((p.letra as string) === 'enorme') p.letra = 'grande'; return p; } // "enorme" existiu até dez/2026
  mudarPrefs(p: Partial<Prefs>) { this.salvar('prefs', { ...this.prefs, ...p }); }

  exportar(): string { return JSON.stringify({ app: 'professor-de-xadrez', versao: 1, data: new Date().toISOString(), dados: Object.fromEntries(LOJAS.map((l) => [l, [...this.dados.get(l)!.values()]])) }); }
  /** Junta a cópia com o que já existe: em cada item vale o mais recente, então nada se perde entre aparelhos. */
  importar(texto: string): { novos: number; atualizados: number } {
    let j: any; try { j = JSON.parse(texto); } catch { throw new Error('O arquivo não é uma cópia do Professor de Xadrez.'); }
    if (j?.app !== 'professor-de-xadrez' || !j.dados) throw new Error('O arquivo não é uma cópia do Professor de Xadrez.');
    if (j.versao > 1) throw new Error('Esta cópia foi feita por uma versão mais nova. Atualize o aplicativo.');
    let novos = 0, atualizados = 0;
    for (const l of LOJAS) for (const x of (Array.isArray(j.dados[l]) ? j.dados[l] : []) as Base[]) {
      if (typeof x?.id !== 'string' || typeof x.em !== 'number') continue;
      if (x.id === 'prefs' && this.dados.get(l)!.has(x.id)) { // tamanho de letra e cores são de cada aparelho; a força do adversário acompanha o aluno
        const dele = x as Prefs, meu = this.prefs;
        if (dele.partidasAdaptadas > meu.partidasAdaptadas) this.gravar('prefs', { ...meu, nivelAdversario: dele.nivelAdversario, partidasAdaptadas: dele.partidasAdaptadas, em: Date.now() } as Base);
        continue;
      }
      const meu = this.dados.get(l)!.get(x.id);
      if (!meu) { novos++; this.gravar(l, x); } else if (x.em > meu.em) { atualizados++; this.gravar(l, x); }
    }
    this.avisar(); return { novos, atualizados };
  }
  /** Apaga o progresso, mas não os cursos que o aluno abriu. */
  apagarTudo() { const cursos = this.todos('prefs').filter((x) => x.id !== 'prefs'); for (const l of LOJAS) { this.dados.get(l)!.clear(); this.db?.transaction(l, 'readwrite').objectStore(l).clear(); } cursos.forEach((c) => this.gravar('prefs', c)); this.avisar(); }
}
export const memoria = new Memoria();

// ---- Revisão espaçada -------------------------------------------------------
const agenda = fsrs({ request_retention: 0.88, maximum_interval: 365, enable_short_term: false });
export const novoSrs = (): Card => createEmptyCard();
export type Nota4 = 'errei' | 'dificil' | 'bom' | 'facil';
const G: Record<Nota4, Grade> = { errei: Rating.Again, dificil: Rating.Hard, bom: Rating.Good, facil: Rating.Easy };
/** Datas viram texto na cópia; aqui voltam a ser datas. */
const reviver = (c: Card): Card => ({ ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined });
export const agendar = (c: Card, n: Nota4, agora = new Date()): Card => agenda.next(reviver(c), agora, G[n]).card;
const fimDoDia = (d = new Date()) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };
export const vencido = (c: Card, agora = new Date()) => new Date(c.due) <= fimDoDia(agora);
export const diasAte = (c: Card, agora = new Date()) => Math.max(0, Math.round((fimDoDia(new Date(c.due)).getTime() - fimDoDia(agora).getTime()) / 864e5));
export const quando = (c: Card) => { const d = diasAte(c); return d === 0 ? 'hoje' : d === 1 ? 'amanhã' : `em ${d} dias`; };
export const hoje = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const novoId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
