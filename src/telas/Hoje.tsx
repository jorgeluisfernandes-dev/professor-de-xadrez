import { useState } from 'react';
import { MAX_REVISOES, META_EXERCICIOS, aberturasVencidas, cartoesVencidos, feitoHoje, sequenciaDias, temaDoDia } from '../nucleo/curso';
import { Icone, useMemoria } from './comum';
import { salvarCopia } from './Ajustes';
import { Instalar } from '../instalar';

export function Hoje({ ir }: { ir: (t: string, x?: string) => void }) {
  const m = useMemoria(); const f = feitoHoje(), vencidos = cartoesVencidos().length, ab = aberturasVencidas().length, dia = temaDoDia(), seq = sequenciaDias();
  if (!m.prefs.boasVindas) return <BoasVindas />;
  const partidas = m.todos('partidas').filter((p) => p.origem === 'app' && p.resultado !== '*'); const precisaCopia = m.todos('tentativas').length + partidas.length > 15 && Date.now() - m.prefs.ultimaCopia > 14 * 864e5;
  const passos = [
    { id: 'revisar', nome: vencidos ? `Rever ${Math.min(vencidos, MAX_REVISOES)} ${vencidos === 1 ? 'posição' : 'posições'}` : 'Revisão em dia', desc: vencidos ? 'Erros seus que estão na hora de voltar.' : 'Nenhum erro antigo para rever hoje.', ok: !vencidos, bot: 'Rever' },
    { id: 'treinar', nome: `${META_EXERCICIOS} exercícios: ${dia.modulo.nome.toLowerCase()}`, desc: f.exercicios > 0 && f.exercicios < META_EXERCICIOS ? `${f.exercicios} de ${META_EXERCICIOS} feitos hoje.` : dia.motivo, ok: f.exercicios >= META_EXERCICIOS, bot: 'Treinar' },
    { id: 'aberturas', nome: ab ? `Lembrar ${ab} ${ab === 1 ? 'abertura' : 'aberturas'}` : 'Uma linha de abertura', desc: ab ? 'Linhas que você já aprendeu.' : 'Aprenda uma ideia nova.', ok: f.aberturas > 0 && !ab, bot: ab ? 'Lembrar' : 'Aprender' },
    { id: 'jogar', nome: 'Uma partida com o professor', desc: `Adversário em ${m.prefs.nivelAdversario}. Ele interrompe se você errar feio.`, ok: f.partidas > 0, bot: 'Jogar' }];
  const prox = passos.find((p) => !p.ok);
  return <div className="pagina estreita"><h1>Treino de hoje</h1><p>{prox ? (seq > 1 ? `Você está treinando há ${seq} dias seguidos.` : 'Faça um passo por vez, sem pressa.') : 'Tudo feito por hoje. Bom trabalho!'}</p>
    <ol className="passos">{passos.map((p) => <li key={p.id} className={p.ok ? 'ok' : ''}><span className="marca">{p.ok ? <Icone n="certo" /> : null}</span><div><h2>{p.nome}</h2><p>{p.desc}</p></div><button className={p === prox ? 'principal' : ''} onClick={() => ir(p.id, 'agora')}>{!p.ok ? p.bot : p.id === 'revisar' ? 'Ver banco' : 'Fazer mais'}</button></li>)}</ol><Instalar curto />
    {precisaCopia && <div className="cartao destaque"><p>Faz tempo que você não salva uma cópia do seu progresso.</p><button onClick={() => void salvarCopia().catch(() => {})}>Salvar cópia agora</button></div>}</div>;
}
function BoasVindas() {
  const m = useMemoria(); const [n, setN] = useState(900); const p = m.prefs;
  return <div className="pagina estreita"><img src="./icones/capivara.svg" alt="" className="mascote" /><h1>Seu professor de xadrez</h1><p>Ele joga no seu nível, avisa quando você erra e guarda cada erro para você treinar depois.</p>
    <fieldset><legend>Seu rating aproximado</legend><p className="numero">{n}</p><label className="faixa"><span>Ajustar</span><input type="range" min={500} max={1700} step={50} value={n} onChange={(e) => setN(+e.target.value)} aria-label="Seu rating aproximado" /></label><p className="nota">Não precisa ser exato. O professor se ajusta nas primeiras partidas.</p></fieldset>
    <fieldset><legend>Tamanho das letras</legend><div className="opcoes">{([['pequena', 'Pequena'], ['normal', 'Normal'], ['grande', 'Grande']] as const).map(([v, t]) => <button key={v} aria-pressed={p.letra === v} onClick={() => m.mudarPrefs({ letra: v })}>{t}</button>)}</div></fieldset>
    <button className="principal grande" onClick={() => m.mudarPrefs({ boasVindas: true, nivelInicial: n, nivelAdversario: Math.max(400, n - 50) })}>Começar</button></div>;
}
