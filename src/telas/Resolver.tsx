import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { julgar, equivalente } from '../nucleo/julgar';
import { porque, resumoChance } from '../nucleo/professor';
import { san } from '../nucleo/notacao';
import type { Cartao } from '../nucleo/memoria';
import { Fala, Icone, NomeAbertura, Sequencia, Tabuleiro, Tela, casa, motor, posicaoEm, seta, som } from './comum';

export interface Resultado { ok: boolean; dicas: number; ms: number; explicacao: string; fenAluno: string; solucao: string[] }
interface Props { titulo: string; subtitulo?: string; abertura?: string; fen: string; lances: string[]; alunoComeca: boolean; cartao?: Cartao; ideia?: string; explicacao?: string; aoTerminar: (r: Resultado) => string | undefined; aoProxima: () => void; rotuloProxima: string; aoSair: () => void }

/** Resolve exercícios de vários lances e cartões do Banco de Capivaradas. */
export function Resolver({ titulo, subtitulo, abertura, fen, lances, alunoComeca, cartao, ideia, explicacao: propria, aoTerminar, aoProxima, rotuloProxima, aoSair }: Props) {
  const inicio0 = alunoComeca ? 0 : 1; const base = posicaoEm(fen, lances, inicio0).fen; const solucao = lances.slice(inicio0); const lado = new Chess(base).turn();
  const [feitos, setFeitos] = useState(0); const [entrou, setEntrou] = useState(alunoComeca); const [estado, setEstado] = useState<'joga' | 'conferindo' | 'errou' | 'resposta' | 'fim'>('joga');
  const [errou, setErrou] = useState(false); const [grau, setGrau] = useState(0); const [msg, setMsg] = useState(''); const [ruim, setRuim] = useState<{ fen: string; ultimo: string; resposta?: string } | null>(null);
  const [passo, setPasso] = useState(0); const [final, setFinal] = useState(''); const [feitoMelhor, setFeitoMelhor] = useState<string | null>(null); const t0 = useRef(Date.now()), acabou = useRef(false), vivo = useRef(true);
  useEffect(() => { vivo.current = true; const t = setTimeout(() => { setEntrou(true); t0.current = Date.now(); if (!alunoComeca) som('lance'); }, 700); return () => { vivo.current = false; clearTimeout(t); motor.cancelar(); }; }, []);
  const pos = posicaoEm(base, solucao, feitos); const esperado = solucao[feitos];
  const mateNoFim = new Chess(posicaoEm(base, solucao, solucao.length).fen).isCheckmate();

  function terminar(ok: boolean, mostrar: boolean) {
    if (acabou.current) return; acabou.current = true;
    const explicacao = cartao?.explicacao || propria || porque({ fen: base, melhorPv: solucao, melhorNota: { cp: 300, mate: mateNoFim ? Math.ceil(solucao.length / 2) : null } }, undefined, undefined, 'é o lance mais forte da posição');
    const extra = aoTerminar({ ok, dicas: grau, ms: Date.now() - t0.current, explicacao, fenAluno: base, solucao }); setFinal([explicacao, extra].filter(Boolean).join('\n')); setEstado(mostrar ? 'resposta' : 'fim'); setPasso(mostrar ? 0 : solucao.length); setRuim(null);
  }
  async function jogar(uci: string) {
    if (estado !== 'joga') return; const g = new Chess(pos.fen); const m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); som('lance');
    let ok = m.lan === esperado || g.isCheckmate() || (!!cartao && feitos === 0 && cartao.aceitos.includes(m.lan));
    if (!ok) {
      setEstado('conferindo'); setRuim({ fen: g.fen(), ultimo: m.lan });
      try {
        const j = await julgar(motor, pos.fen, m.lan); if (!vivo.current) return;
        if (equivalente(j.melhor, j.feito)) { if (cartao?.tipo === 'capivarada') ok = true; else { setRuim(null); setEstado('joga'); setMsg(`${san(m.san)} também é bom, mas o exercício pede outro caminho. Tente mais uma vez.`); return; } }
        else { som('errado'); setErrou(true); setMsg([j.explicacao?.problema ?? 'Esse lance não resolve a posição.', resumoChance(j.melhor, j.feito)].join('\n')); setRuim({ fen: g.fen(), ultimo: m.lan, resposta: j.feito.pv[1] }); setEstado('errou'); return; }
      } catch { if (!vivo.current) return; som('errado'); setErrou(true); setMsg('Não é este o lance.'); setEstado('errou'); return; }
    }
    setRuim(null); setMsg('');
    if (m.lan !== esperado) { setFeitoMelhor(san(m.san)); setFeitos(feitos); setEstado('fim'); som('certo'); terminar(!errou, false); return; }
    const n = feitos + 1; setFeitos(n);
    if (n >= solucao.length) { som('certo'); terminar(!errou, false); return; }
    setEstado('conferindo'); setTimeout(() => { if (!vivo.current) return; som('lance'); setFeitos(n + 1); if (n + 1 >= solucao.length) terminar(!errou, false); else { setEstado('joga'); setGrau((x) => x); setMsg('Isso! Continue.'); } }, 600);
  }
  const g = new Chess(pos.fen); const peca = esperado && g.get(esperado.slice(0, 2) as any); const nomes: Record<string, string> = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' };
  const dica = grau === 1 ? (ideia && !feitos ? ideia : cartao ? 'Antes de jogar, veja o que o adversário ameaça e quais peças estão sem defesa.' : 'Olhe primeiro os xeques, depois as capturas, depois as ameaças.') : grau === 2 && peca ? `A peça que joga é ${nomes[peca.type]} de ${esperado.slice(0, 2)}.` : grau >= 3 ? `Leve ${nomes[peca ? peca.type : 'p']} para ${esperado?.slice(2, 4)}.` : '';
  const acabouJa = estado === 'fim' || estado === 'resposta';
  const vista = acabouJa ? posicaoEm(base, solucao, passo) : ruim ? ruim : entrou ? pos : { fen, ultimo: undefined };
  const formas = acabouJa ? (passo < solucao.length && passo % 2 === 0 ? [seta(solucao[passo], 'green'), ...(passo === 0 && cartao?.jogado ? [seta(cartao.jogado, 'red')] : [])] : []) : estado === 'errou' && ruim?.resposta ? [seta(ruim.resposta, 'red')] : estado === 'joga' && grau >= 2 ? (grau === 2 ? [casa(esperado.slice(0, 2))] : [seta(esperado, 'blue')]) : [];
  const jogadoSan = cartao?.jogado ? san(new Chess(cartao.fen).move(cartao.jogado).san) : '';
  return <Tela topo={<h1 className="titulo-tab">{titulo}</h1>} tabuleiro={<Tabuleiro fen={vista.fen} ultimo={vista.ultimo ?? (!alunoComeca && entrou && !acabouJa ? lances[0] : undefined)} lado={lado} jogavel={estado === 'joga' && entrou} aoJogar={jogar} formas={formas} />}>
    <NomeAbertura nome={abertura} />
    {!acabouJa && estado !== 'errou' && <Fala titulo={`${lado === 'w' ? 'Brancas' : 'Pretas'} jogam`} texto={[subtitulo, jogadoSan ? `Nesta posição você jogou ${jogadoSan}. Encontre um lance melhor.` : 'Encontre o melhor lance.', msg, dica].filter(Boolean).join('\n')}>
      <div className="pilha"><button disabled={estado !== 'joga' || grau >= 3} onClick={() => setGrau(grau + 1)}><Icone n="dica" /> {grau >= 3 ? 'Não há mais dicas' : grau ? 'Mais uma dica' : 'Dica'}</button><button className="simples" disabled={estado !== 'joga'} onClick={() => terminar(false, true)}>Não sei, mostrar resposta</button></div></Fala>}
    {estado === 'errou' && <Fala tom="alerta" titulo="Ainda não" texto={msg}><div className="pilha"><button className="principal" onClick={() => { setRuim(null); setMsg(''); setEstado('joga'); }}><Icone n="desfazer" /> Tentar de novo</button><button onClick={() => terminar(false, true)}>Mostrar resposta</button></div></Fala>}
    {acabouJa && <Fala tom={estado === 'fim' ? 'bom' : 'neutro'} titulo={estado === 'fim' ? (feitoMelhor ? `${feitoMelhor} também resolve!` : errou ? 'Agora sim!' : 'Certo!') : 'A resposta'} texto={final}><Sequencia fen={base} ucis={solucao} passo={passo} aoMudar={setPasso} nome="Reveja os lances" /><div className="pilha"><button className="principal" autoFocus onClick={aoProxima}>{rotuloProxima} <Icone n="dir" /></button></div></Fala>}
    <div className="linha rodape"><button className="simples" onClick={aoSair}>Sair</button></div>
  </Tela>;
}
