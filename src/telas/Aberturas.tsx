import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { REPERTORIO, type LinhaAbertura } from '../nucleo/repertorio';
import { agendar, memoria, novoId, novoSrs, quando, vencido } from '../nucleo/memoria';
import { julgar } from '../nucleo/julgar';
import { san } from '../nucleo/notacao';
import { chave } from '../nucleo/posicao';
import { Fala, Icone, Tabuleiro, Tela, motor, seta, som, useMemoria } from './comum';

let catalogo: { lista: [string, string, string][]; pos: Record<string, number> } | null = null;
export async function carregarAberturas() { return (catalogo ??= await (await fetch(new URL('dados/aberturas.json', document.baseURI))).json())!; }
/** Nome da última posição conhecida da partida. */
export function nomeAbertura(c: typeof catalogo, fens: string[]): string { if (!c) return ''; for (let i = Math.min(fens.length, 36) - 1; i >= 0; i--) { const n = c.pos[chave(fens[i])]; if (n !== undefined) return `${c.lista[n][1]} (${c.lista[n][0]})`; } return ''; }

export function Aberturas({ direto, ir }: { direto: boolean; ir: (t: string) => void }) {
  const m = useMemoria(); const [aberta, setAberta] = useState<{ l: LinhaAbertura; cor: 'w' | 'b'; modo: 'ver' | 'treinar'; n: number } | null>(null); const [busca, setBusca] = useState(''); const [cat, setCat] = useState(catalogo); const [corLivre, setCorLivre] = useState<'w' | 'b'>('w');
  const vencidas = () => m.todos('aberturas').filter((a) => vencido(a.srs)).map((a) => { const [id, cor] = a.id.split(':'); return { l: REPERTORIO.find((x) => x.id === id)!, cor: cor as 'w' | 'b' }; }).filter((x) => x.l);
  useEffect(() => { carregarAberturas().then(setCat).catch(() => {}); const v = vencidas(); if (direto) { if (v[0]) setAberta({ ...v[0], modo: 'treinar', n: 0 }); else { const l = REPERTORIO.find((x) => !m.um('aberturas', `${x.id}:${x.lado}`)); if (l) setAberta({ l, cor: l.lado, modo: 'ver', n: 0 }); } } }, []);
  if (aberta) return <Linha key={`${aberta.l.id}${aberta.cor}${aberta.modo}${aberta.n}`} {...aberta} aoTreinar={() => setAberta({ ...aberta, modo: 'treinar', n: aberta.n + 1 })} aoVer={() => setAberta({ ...aberta, modo: 'ver', n: aberta.n + 1 })} aoSair={() => setAberta(null)} aoProxima={() => { const v = vencidas()[0]; if (v) setAberta({ ...v, modo: 'treinar', n: aberta.n + 1 }); else if (direto) ir('hoje'); else setAberta(null); }} />;
  const cartao = (l: LinhaAbertura) => { const e = m.um('aberturas', `${l.id}:${l.lado}`); return <article key={l.id} className="cartao"><h3>{l.nome}</h3><p>{l.resumo}</p>{e && <p className="nota">Volta {quando(e.srs)}.</p>}<div className="linha"><button className={e ? '' : 'principal'} onClick={() => setAberta({ l, cor: l.lado, modo: 'ver', n: 0 })}>Aprender</button><button onClick={() => setAberta({ l, cor: l.lado, modo: 'treinar', n: 0 })}>Treinar</button></div></article>; };
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const achadas = busca.trim().length >= 3 && cat ? cat.lista.filter((x) => norm(x[1] + ' ' + x[0]).includes(norm(busca.trim())) && x[2].split(' ').length >= 4).slice(0, 20) : [];
  return <div className="pagina"><h1>Aberturas</h1><p>Aprenda a ideia de cada lance e depois treine de memória. As linhas voltam para revisão nos dias certos.</p>
    <h2>Jogando de brancas</h2><div className="grade larga">{REPERTORIO.filter((l) => l.lado === 'w').map(cartao)}</div><h2>Jogando de pretas</h2><div className="grade larga">{REPERTORIO.filter((l) => l.lado === 'b').map(cartao)}</div>
    <h2>Catálogo completo</h2><p>Mais de 3.800 linhas, com nomes em inglês. Sem comentários, para treinar de memória.</p><label className="campo">Procurar<input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Exemplo: French, Sicilian, B20" /></label>
    <div className="opcoes"><button aria-pressed={corLivre === 'w'} onClick={() => setCorLivre('w')}>Treinar de brancas</button><button aria-pressed={corLivre === 'b'} onClick={() => setCorLivre('b')}>Treinar de pretas</button></div>
    <div className="lista">{achadas.map((x, i) => <button key={i} onClick={() => setAberta({ l: { id: '', nome: x[1], lado: corLivre, resumo: '', planos: [], lances: x[2], notas: {} }, cor: corLivre, modo: 'treinar', n: 0 })}><strong>{x[1]}</strong> <small>{x[0]} · {x[2].split(' ').slice(0, 8).map(san).join(' ')}{x[2].split(' ').length > 8 ? '…' : ''}</small></button>)}{busca.trim().length >= 3 && !achadas.length && <p>Nenhuma abertura com esse nome. Tente em inglês.</p>}</div></div>;
}
function Linha({ l, cor, modo, aoTreinar, aoVer, aoSair, aoProxima }: { l: LinhaAbertura; cor: 'w' | 'b'; modo: 'ver' | 'treinar'; aoTreinar: () => void; aoVer: () => void; aoSair: () => void; aoProxima: () => void }) {
  const lances = l.lances.split(' '); const [n, setN] = useState(0), [erros, setErros] = useState(0), [msg, setMsg] = useState(''), [mostra, setMostra] = useState(false), [volta, setVolta] = useState(''); const vivo = useRef(true), salvo = useRef(false);
  const g = new Chess(); let ultimo: string | undefined; for (const s of lances.slice(0, n)) ultimo = g.move(s).lan; const fim = n >= lances.length, minha = g.turn() === cor; const prox = fim ? null : new Chess(g.fen()).move(lances[n]);
  useEffect(() => () => { vivo.current = false; motor.cancelar(); }, []); useEffect(() => { vivo.current = true; if (modo === 'treinar' && !fim && !minha) { const t = setTimeout(() => { som('lance'); setN(n + 1); }, n === 0 ? 700 : 500); return () => clearTimeout(t); } }, [n, modo]);
  useEffect(() => { if (modo === 'treinar' && fim && !salvo.current) { salvo.current = true; som('certo'); if (!l.id) return; const id = `${l.id}:${cor}`, v = memoria.um('aberturas', id); const srs = agendar(v?.srs ?? novoSrs(), erros === 0 ? 'bom' : erros <= 2 ? 'dificil' : 'errei'); memoria.salvar('aberturas', { id, srs, vezes: (v?.vezes ?? 0) + 1, erros }); memoria.salvar('tentativas', { id: novoId(), tipo: 'abertura', ref: id, tema: l.id, ok: erros === 0, ms: 0, dicas: 0 }); setVolta(quando(srs)); } }, [fim]);
  async function jogar(u: string) {
    if (!prox || !minha) return; if (u === prox.lan) { som('lance'); setMsg(l.notas[n + 1] ?? ''); setMostra(false); setN(n + 1); return; }
    som('errado'); setErros(erros + 1); const f = g.fen(), s = san(new Chess(f).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); setMsg(`${s} não é o lance desta linha. Tente lembrar.`); setMostra(erros >= 0 && msg.includes('não é o lance')); setN(n);
    try { const j = await julgar(motor, f, u, undefined, 12, 600); if (vivo.current) setMsg(j.queda < 4 ? `${s} também é jogável, mas a linha que você estuda segue outro caminho.` : `${s} não é bom aqui. ${j.explicacao?.problema ?? ''}`); } catch { /* segue sem comentário */ }
  }
  const nota = l.notas[n]; const corTexto = cor === 'w' ? 'brancas' : 'pretas';
  return <Tela topo={<h1 className="titulo-tab">{l.nome}</h1>} tabuleiro={<Tabuleiro fen={g.fen()} ultimo={ultimo} lado={cor} jogavel={modo === 'treinar' && minha && !fim} aoJogar={jogar} formas={modo === 'treinar' && mostra && prox ? [seta(prox.lan, 'blue')] : []} />}>
    {modo === 'ver' && (n === 0 ? <Fala titulo="A ideia" texto={[l.resumo, ...l.planos].join('\n')} /> : <Fala titulo={`${Math.floor((n - 1) / 2) + 1}${n % 2 ? '.' : '…'} ${san(lances[n - 1])}`} texto={nota ?? 'Lance natural do adversário.'} />)}
    {modo === 'ver' && <div className="linha"><button disabled={!n} onClick={() => setN(n - 1)}><Icone n="esq" /> Voltar</button>{!fim && <button className="principal" onClick={() => { som('lance'); setN(n + 1); }}>{n ? 'Próximo lance' : 'Começar'} <Icone n="dir" /></button>}</div>}
    {modo === 'ver' && fim && <div className="pilha"><button className="principal" onClick={aoTreinar}>Agora treinar de memória</button></div>}
    {modo === 'treinar' && !fim && <Fala titulo={minha ? `Sua vez, de ${corTexto}` : 'O adversário joga'} texto={[msg, mostra && prox ? `O lance é ${san(prox.san)}. ${l.notas[n + 1] ?? ''}` : ''].filter(Boolean).join('\n') || (minha ? 'Jogue o próximo lance da linha.' : undefined)}><div className="pilha"><button disabled={!minha || mostra} onClick={() => { setMostra(true); setErros(erros + 1); }}><Icone n="dica" /> Mostrar o lance</button></div></Fala>}
    {modo === 'treinar' && fim && <Fala tom="bom" titulo="Linha completa" texto={(erros ? `Você precisou de ajuda ${erros} ${erros === 1 ? 'vez' : 'vezes'}.` : 'Sem nenhum erro!') + (volta ? ` Ela volta ${volta}.` : '')}><div className="pilha"><button className="principal" onClick={aoProxima}>Continuar</button><button onClick={aoTreinar}>Repetir</button>{l.id && <button className="simples" onClick={aoVer}>Rever as explicações</button>}</div></Fala>}
    <div className="linha rodape"><button className="simples" onClick={aoSair}>Sair</button></div></Tela>;
}
