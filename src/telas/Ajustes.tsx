import { useState } from 'react';
import { memoria } from '../nucleo/memoria';
import { Instalar } from '../instalar';
import { Confirmar, Tabuleiro, falar, useMemoria } from './comum';

export async function salvarCopia() {
  const d = new Date(), nome = `professor-de-xadrez-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`; const blob = new Blob([memoria.exportar()], { type: 'application/json' });
  // Dentro do Claude, o arquivo é entregue pela própria página; no site publicado, pelo navegador.
  const claude = (window as any).claude; const entrega = claude?.use ? await Promise.race([claude.use('downloads'), new Promise((r) => setTimeout(r, 5000))]).catch(() => null) : null;
  if (entrega) { await entrega.save({ filename: nome, data: blob }); memoria.mudarPrefs({ ultimaCopia: Date.now() }); return nome; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); memoria.mudarPrefs({ ultimaCopia: Date.now() }); return nome;
}
export function Ajustes() {
  const m = useMemoria(), p = m.prefs; const [msg, setMsg] = useState('');
  const op = <K extends keyof typeof p>(k: K, itens: [(typeof p)[K], string][]) => <div className="opcoes">{itens.map(([v, t]) => <button key={String(v)} aria-pressed={p[k] === v} onClick={() => m.mudarPrefs({ [k]: v } as any)}>{t}</button>)}</div>;
  return <div className="pagina estreita"><h1>Ajustes</h1>
    <Instalar />
    <fieldset><legend>Tamanho das letras</legend>{op('letra', [['pequena', 'Pequena'], ['normal', 'Normal'], ['grande', 'Grande']])}</fieldset>
    <fieldset><legend>Fundo</legend>{op('tema', [['claro', 'Claro'], ['escuro', 'Escuro']])}</fieldset>
    <fieldset><legend>Cores do tabuleiro</legend>{op('tabuleiro', [['azul', 'Azul'], ['cinza', 'Cinza (Gray)'], ['verde', 'Verde'], ['madeira', 'Madeira'], ['contraste', 'Alto contraste']])}<div className="prova"><Tabuleiro fen="r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3" lado="w" /></div><p className="nota">Peças: Cburnett, as mesmas do Lichess.</p></fieldset>
    <fieldset><legend>Barra de avaliação</legend>{op('barra', [[true, 'Mostrar'], [false, 'Esconder']])}<p className="nota">Aparece nas partidas e na análise. Nos exercícios não, para não entregar a resposta.</p></fieldset>
    <fieldset><legend>Leitura em voz alta</legend>{op('vozAuto', [[false, 'Só quando eu pedir'], [true, 'Ler sempre']])}<button className="simples" onClick={() => falar('Olá! Esta é a voz do seu professor de xadrez.')}>Testar a voz</button></fieldset>
    <fieldset><legend>Letras das peças</legend>{op('notacao', [['pt', 'Português: Cf3, Dh5'], ['en', 'Internacional: Nf3, Qh5']])}</fieldset>
    <fieldset><legend>Sons</legend>{op('som', [[true, 'Ligados'], [false, 'Desligados']])}</fieldset>
    <fieldset><legend>Cópia do seu progresso</legend><p>O progresso fica guardado neste aparelho. Para levar a outro, salve a cópia aqui e abra-a lá. As duas histórias se juntam, e nada se perde.</p>
      <div className="linha"><button className="principal" onClick={async () => { try { const n = await salvarCopia(); setMsg(`Cópia salva: ${n}`); } catch { setMsg('A cópia não foi salva. Tente de novo.'); } }}>Salvar cópia</button><label className="botao">Abrir cópia<input type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const r = m.importar(await f.text()); setMsg(r.novos + r.atualizados ? `Pronto: ${r.novos} itens novos e ${r.atualizados} atualizados.` : 'Este aparelho já estava em dia.'); } catch (x) { setMsg((x as Error).message); } }} /></label></div>
      <p className="nota">{p.ultimaCopia ? `Última cópia: ${new Date(p.ultimaCopia).toLocaleDateString('pt-BR')}.` : 'Você ainda não salvou nenhuma cópia.'}{m.soMemoria && ' Atenção: este navegador não permitiu guardar dados. Salve uma cópia antes de fechar.'}</p>{msg && <p className="aviso" role="status">{msg}</p>}</fieldset>
    <fieldset><legend>Recomeçar</legend><Confirmar rotulo="Apagar todo o progresso" pergunta="Isto apaga partidas, capivaradas e níveis deste aparelho. Não há como desfazer." sim="Apagar tudo" aoConfirmar={() => { m.apagarTudo(); setMsg('Tudo apagado.'); }} /></fieldset>
    <p className="nota">Programa livre, licença GPL-3.0. Motor: Stockfish. Tabuleiro: chessground, do Lichess. Exercícios e nomes de aberturas: Lichess, uso livre. Letra: Atkinson Hyperlegible, do Braille Institute.</p></div>;
}
