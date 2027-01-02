import { useEffect, useRef, useState } from 'react';
import { textoAula, type Grau, type PosicaoAula } from '../nucleo/aulas';
import { conferirCasas, textoCasas, type Conferencia } from '../nucleo/casas';
import type { Escolha } from './Escolher';
import { Fala, Icone, NomeAbertura, Tabuleiro, Tela, casa, som } from './comum';

interface Props { p: PosicaoAula; titulo: string; aoTerminar: (r: Escolha) => string | undefined; aoProxima: () => void; rotuloProxima: string; aoSair: () => void }
/** Exercício de marcar casas: toque nas casas fracas do adversário e confira. Vale a primeira conferência. */
export function Marcar({ p, titulo, aoTerminar, aoProxima, rotuloProxima, aoSair }: Props) {
  const lado = p.fen.split(' ')[1] as 'w' | 'b', dele = lado === 'w' ? 'pretas' : 'brancas', alvo = p.casas!;
  const [marcadas, setMarcadas] = useState<string[]>([]), [r, setR] = useState<Conferencia | null>(null), [fim, setFim] = useState(false), [dicas, setDicas] = useState(0), [extra, setExtra] = useState<string>();
  const t0 = useRef(Date.now()), nota = useRef<Grau | null>(null); useEffect(() => { t0.current = Date.now(); }, []);
  const tocar = (c: string) => { if (fim) return; setR(null); setMarcadas((m) => (m.includes(c) ? m.filter((x) => x !== c) : [...m, c])); };
  const terminar = () => { setExtra(aoTerminar({ grau: nota.current === 'otimo' && dicas > 1 ? 'bom' : nota.current ?? 'fraco', dicas, ms: Date.now() - t0.current })); setFim(true); };
  const conferir = () => { const x = conferirCasas(p, marcadas); nota.current ??= x.grau; setR(x); som(x.grau === 'otimo' ? 'certo' : 'errado'); if (x.grau === 'otimo') terminar(); };
  const formas = fim ? alvo.map((c) => casa(c, 'green')) : marcadas.map((c) => casa(c, r ? (r.certas.includes(c) ? 'green' : r.erradas.includes(c) ? 'red' : 'yellow') : 'blue'));
  const dica = [dicas > 0 && textoAula(p.ideia), dicas > 1 && (alvo.length > 1 ? `São ${alvo.length} casas.` : 'É uma casa só.')].filter(Boolean).join('\n');
  const pergunta = textoAula(p.pergunta ?? `Toque nas casas fracas das ${dele}. Depois toque em Conferir.`), tituloFim = nota.current === 'otimo' ? 'Muito bem!' : r?.grau === 'otimo' ? 'Agora sim!' : 'As casas fracas';
  return <Tela topo={<h1 className="titulo-tab">{titulo}</h1>} tabuleiro={<Tabuleiro fen={p.fen} lado={lado} aoTocar={fim ? undefined : tocar} formas={formas} pintar />}>
    <NomeAbertura nome={p.abertura ?? p.tema} rotulo={p.abertura ? 'Abertura' : 'Tema'} />
    {!fim && <Fala tom={r ? 'alerta' : 'neutro'} titulo={r ? (r.certas.length ? 'Quase' : 'Ainda não') : 'Marque as casas fracas'} texto={[r ? textoCasas(p.fen, r) : pergunta, dica].filter(Boolean).join('\n')}>
      {marcadas.length > 0 && <p>Marcadas: <strong>{[...marcadas].sort().join(', ')}</strong>. Toque de novo para desmarcar.</p>}
      <div className="pilha"><button className="principal" disabled={!marcadas.length || !!r} onClick={conferir}><Icone n="certo" /> Conferir</button><button disabled={dicas > 1} onClick={() => setDicas(dicas + 1)}><Icone n="dica" /> {dicas > 1 ? 'Não há mais dicas' : dicas ? 'Mais uma dica' : 'Dica'}</button><button className="simples" onClick={terminar}>Não sei, mostrar resposta</button></div></Fala>}
    {fim && <Fala tom={nota.current === 'otimo' ? 'bom' : 'neutro'} titulo={tituloFim} texto={[`${alvo.length > 1 ? 'Casas fracas' : 'Casa fraca'}: ${alvo.join(', ')}.`, textoAula(p.quadro)].join('\n')}>
      {extra && <p><strong>{extra}</strong></p>}<div className="pilha"><button className="principal" autoFocus onClick={aoProxima}>{rotuloProxima} <Icone n="dir" /></button></div></Fala>}
    <div className="linha rodape"><button className="simples" onClick={aoSair}>Sair</button></div>
  </Tela>;
}
