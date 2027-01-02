import { useEffect, useRef, useState } from 'react';
import { FINAIS, META_EXERCICIOS, NOME_TEMA, TRILHA, carregarExercicios, escolherExercicio, estadoTrilha, moduloDe, registrarExercicio, temaDoDia, type Exercicio, type Modulo } from '../nucleo/curso';
import { FORCA_MAXIMA } from '../nucleo/adversario';
import { guardarExercicio } from '../nucleo/cartoes';
import { memoria, novoId } from '../nucleo/memoria';
import { cursos, type Aula as TAula } from '../nucleo/aulas';
import type { Passo } from '../nucleo/escolha';
import { AbrirArquivo, Aula, PaginaCurso, Serie } from './Aula';
import { Resolver } from './Resolver';
import { Fala, Icone, useMemoria } from './comum';
import type { Pedido } from './Jogar';

export function registrarFinal(id: string, ok: boolean) { memoria.salvar('tentativas', { id: novoId(), tipo: 'final', ref: id, tema: 'finais', ok, ms: 0, dicas: 0 }); }
export function Treinar({ direto, ir, jogarPosicao }: { direto: boolean; ir: (t: string) => void; jogarPosicao: (p: Pedido) => void }) {
  const m = useMemoria(); const [pronto, setPronto] = useState(false); const [falha, setFalha] = useState(false);
  const [sessao, setSessao] = useState<Modulo[] | null>(null), [aula, setAula] = useState<Modulo | null>(null), [especial, setEspecial] = useState<TAula | null>(null), [serie, setSerie] = useState<{ nome: string; passos: Passo[] } | null>(null), [msg, setMsg] = useState('');
  const carregar = () => { setFalha(false); carregarExercicios().then(() => setPronto(true)).catch(() => setFalha(true)); };
  useEffect(() => { carregar(); if (direto) { const d = temaDoDia().modulo; if (m.um('niveis', d.id)) setSessao([d]); else setAula(d); } }, []);
  if (especial) return <Aula aula={especial} aoSair={() => setEspecial(null)} jogarPosicao={jogarPosicao} />;
  if (serie) return <Serie {...serie} aoSair={() => setSerie(null)} />;
  const lista = cursos(), aberto = lista.find((c) => c.id === m.prefs.cursoAberto);
  const topo = <><h1>{lista.length ? 'Cursos' : 'Seu curso'}</h1>{lista.length > 0 && <div className="opcoes cursos">{[{ id: '', nome: 'Curso do Claude' }, ...lista].map((c) => <button key={c.id} className="grande" aria-pressed={(aberto?.id ?? '') === c.id} onClick={() => { setMsg(''); m.mudarPrefs({ cursoAberto: c.id }); }}>{c.nome}</button>)}</div>}</>;
  if (aberto && !sessao && !aula) return <PaginaCurso curso={aberto} topo={topo} msg={msg} aoMsg={setMsg} aoAbrir={(a) => { setMsg(''); setEspecial(a); window.scrollTo(0, 0); }} aoSerie={(nome, passos) => { setMsg(''); setSerie({ nome, passos }); window.scrollTo(0, 0); }} />;
  if (falha) return <div className="pagina estreita"><h1>Treinar</h1><p>Os exercícios não carregaram. Verifique a internet na primeira vez que abrir o aplicativo.</p><button className="principal" onClick={carregar}>Tentar de novo</button></div>;
  if (!pronto) return <div className="pagina estreita"><p>Carregando exercícios…</p></div>;
  if (aula) return <div className="pagina estreita"><h1>{aula.nome}</h1><Fala texto={aula.aula.join('\n')} /><div className="pilha"><button className="principal grande" onClick={() => { setSessao([aula]); setAula(null); }}>Começar exercícios</button><button className="simples" onClick={() => setAula(null)}>Voltar à trilha</button></div></div>;
  if (sessao) return <Sessao modulos={sessao} aoSair={() => setSessao(null)} ir={ir} />;
  const trilha = estadoTrilha(), dia = temaDoDia(); const treinados = trilha.filter((t) => t.n > 0).map((t) => t.modulo);
  const feitos = new Set(m.todos('tentativas').filter((t) => t.tipo === 'final' && t.ok).map((t) => t.ref));
  return <div className="pagina">{topo}{msg && <p className="aviso" role="status">{msg}</p>}
    <div className="cartao destaque"><h2>Tema de hoje: {dia.modulo.nome}</h2><p>{dia.motivo}</p><div className="linha"><button className="principal" onClick={() => setSessao([dia.modulo])}>Treinar {META_EXERCICIOS} exercícios</button><button onClick={() => setAula(dia.modulo)}>Ler a aula</button>{treinados.length > 1 && <button onClick={() => setSessao(treinados)}>Misturar temas</button>}</div></div>
    {!lista.length && <div className="linha"><p>Recebeu um arquivo de curso?</p><AbrirArquivo rotulo="Abrir arquivo do curso" aoAbrir={setMsg} /></div>}
    <h2>Trilha</h2><ol className="trilha">{trilha.map((t) => <li key={t.modulo.id} className={t.estado}><button onClick={() => setAula(t.modulo)}><span className="marca">{t.estado === 'concluido' ? <Icone n="certo" /> : TRILHA.indexOf(t.modulo) + 1}</span><span className="corpo"><strong>{t.modulo.nome}</strong><small>{t.n ? `Nível ${t.nivel} de ${t.modulo.meta} · ${t.n} feitos` : `Meta: nível ${t.modulo.meta}`}</small><span className="barra"><i style={{ width: `${t.progresso * 100}%` }} /></span></span></button></li>)}</ol>
    <p className="nota">Um tema é concluído com pelo menos 15 exercícios e o nível na meta. Se o nível cair, ele volta para a trilha.</p>
    <h2>Finais práticos</h2><p>Jogue contra o computador na força máxima.</p><div className="grade larga">{FINAIS.map((f) => <article key={f.id} className="cartao"><h3>{f.nome} {feitos.has(f.id) && <span className="etq melhor">Feito</span>}</h3><p>{f.objetivo === 'v' ? 'Objetivo: vencer.' : 'Objetivo: empatar.'}</p><button onClick={() => jogarPosicao({ fen: f.fen, cor: f.fen.split(' ')[1] as 'w' | 'b', nivel: FORCA_MAXIMA, titulo: f.nome, final: f })}>Jogar</button></article>)}</div>
  </div>;
}
function Sessao({ modulos, aoSair, ir }: { modulos: Modulo[]; aoSair: () => void; ir: (t: string) => void }) {
  const vistos = useRef(new Set<string>()); const [i, setI] = useState(0), [certos, setCertos] = useState(0);
  const sortear = (): { m: Modulo; e: Exercicio } | null => { const m = modulos[Math.floor(Math.random() * modulos.length)]; const e = escolherExercicio(m, vistos.current); if (e) vistos.current.add(e.id); return e && { m, e }; };
  const [x, setX] = useState(sortear); const misto = modulos.length > 1;
  if (!x) return <div className="pagina estreita"><h1>Tema esgotado</h1><p>Você já viu todos os exercícios deste tema nos últimos 45 dias.</p><button className="principal" onClick={aoSair}>Voltar à trilha</button></div>;
  if (i >= META_EXERCICIOS) return <div className="pagina estreita"><h1>Treino concluído</h1><p>Você acertou <strong>{certos} de {META_EXERCICIOS}</strong> de primeira, sem dica.</p><p>{certos >= 7 ? 'Muito bom: os próximos serão mais difíceis.' : certos >= 4 ? 'No ponto certo: difícil o bastante para aprender.' : 'Os próximos serão mais fáceis, para firmar a ideia.'} Os que você errou voltam na revisão.</p><div className="pilha"><button className="principal" onClick={() => { setI(0); setCertos(0); setX(sortear()); }}>Mais {META_EXERCICIOS}</button><button onClick={() => ir('hoje')}>Voltar para hoje</button><button className="simples" onClick={aoSair}>Ver a trilha</button></div></div>;
  const { m, e } = x, aluno = e.lances.length % 2 === 1;
  return <Resolver key={e.id} titulo={misto ? `Temas misturados, ${i + 1} de ${META_EXERCICIOS}` : `${m.nome}, ${i + 1} de ${META_EXERCICIOS}`} fen={e.fen} lances={e.lances} alunoComeca={aluno} rotuloProxima={i + 1 < META_EXERCICIOS ? 'Próximo exercício' : 'Ver resultado'}
    aoTerminar={(r) => { const d = registrarExercicio(m.id, e, r.ok, r.ms, r.dicas); if (r.ok && !r.dicas) setCertos((c) => c + 1); if (!r.ok) guardarExercicio(e, r.fenAluno, r.solucao, e.temas.map((t) => moduloDe(t)?.id).find(Boolean) ?? m.id, r.explicacao); return `${misto ? `Tema: ${NOME_TEMA[m.id]}. ` : ''}Seu nível neste tema: ${memoria.um('niveis', m.id)!.nivel} (${d >= 0 ? '+' : '−'}${Math.abs(d)}).`; }}
    aoProxima={() => { setI(i + 1); if (i + 1 < META_EXERCICIOS) setX(sortear()); }} aoSair={aoSair} />;
}
