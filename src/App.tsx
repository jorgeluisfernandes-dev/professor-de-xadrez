import { Component, useEffect, useState, type ReactNode } from 'react';
import { Jogar, type Pedido } from './telas/Jogar';
import { Revisar } from './telas/Revisar';
import { Treinar } from './telas/Treinar';
import { Aberturas } from './telas/Aberturas';
import { Analise } from './telas/Analise';
import { Ajustes } from './telas/Ajustes';
import { Hoje } from './telas/Hoje';
import { Icone, calar, useMemoria } from './telas/comum';

const MENU = [['hoje', 'Hoje'], ['jogar', 'Jogar'], ['revisar', 'Capivaradas', 'banco'], ['treinar', 'Curso'], ['aberturas', 'Aberturas'], ['analise', 'Análise'], ['ajustes', 'Ajustes']] as const;
class Protecao extends Component<{ children: ReactNode; aoVoltar: () => void }, { erro: boolean }> { state = { erro: false }; static getDerivedStateFromError() { return { erro: true }; } componentDidCatch(e: unknown) { console.error(e); }
  render() { return this.state.erro ? <div className="pagina estreita"><h1>Algo deu errado nesta tela</h1><p>Seu progresso está guardado.</p><button className="principal" onClick={() => { this.setState({ erro: false }); this.props.aoVoltar(); }}>Voltar para hoje</button></div> : this.props.children; } }
export function App() {
  const m = useMemoria(), p = m.prefs; const [tela, setTela] = useState(() => { const h = location.hash.slice(1); return MENU.some(([t]) => t === h) ? h : 'hoje'; }); const [extra, setExtra] = useState<string | undefined>(); const [pedido, setPedido] = useState<Pedido | null>(null); const [n, setN] = useState(0);
  const ir = (t: string, x?: string) => { calar(); setTela(t); setExtra(x); setN((k) => k + 1); if (location.hash.slice(1) !== t) history.pushState(null, '', '#' + t); window.scrollTo(0, 0); };
  const jogarPosicao = (x: Pedido) => { setPedido(x); ir('jogar'); };
  useEffect(() => { const f = () => { const h = location.hash.slice(1) || 'hoje'; if (MENU.some(([t]) => t === h)) { setTela(h); setExtra(undefined); setPedido(null); setN((k) => k + 1); } }; addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  useEffect(() => { const r = document.documentElement; r.dataset.letra = p.letra; r.dataset.tema = p.tema; r.dataset.tabuleiro = p.tabuleiro; document.querySelector('meta[name=theme-color]')?.setAttribute('content', p.tema === 'claro' ? '#0d4259' : '#0b1215'); }, [p.letra, p.tema, p.tabuleiro]);
  return <><nav aria-label="Principal">{MENU.map(([t, nome, ic]) => <button key={t} aria-current={tela === t ? 'page' : undefined} onClick={() => { setPedido(null); ir(t); }}><Icone n={ic ?? t} /><span>{nome}</span></button>)}</nav>
    <main key={n}><Protecao aoVoltar={() => ir('hoje')}>
      {tela === 'hoje' && <Hoje ir={ir} />}{tela === 'jogar' && <Jogar pedido={pedido} limparPedido={() => setPedido(null)} ir={ir} />}{tela === 'revisar' && <Revisar direto={extra === 'agora'} ir={ir} />}{tela === 'treinar' && <Treinar direto={extra === 'agora'} ir={ir} jogarPosicao={jogarPosicao} />}
      {tela === 'aberturas' && <Aberturas direto={extra === 'agora'} ir={ir} />}{tela === 'analise' && <Analise id={extra} ir={ir} jogarPosicao={jogarPosicao} />}{tela === 'ajustes' && <Ajustes />}</Protecao></main></>;
}
