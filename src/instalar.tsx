import { useEffect, useState } from 'react';

// O navegador avisa que o app pode ser instalado; guardamos o convite para usar no nosso botão.
let convite: any = null, instalado = false; const ouvintes = new Set<() => void>(); const avisar = () => ouvintes.forEach((f) => f());
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e; avisar(); });
window.addEventListener('appinstalled', () => { convite = null; instalado = true; avisar(); });
const comoApp = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;

function passos() {
  const u = navigator.userAgent;
  if (/SamsungBrowser/.test(u)) return 'No navegador da Samsung: abra o menu, toque em “Adicionar página a” e escolha “Tela inicial”.';
  if (/iPad|iPhone/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return 'No Safari: toque em Compartilhar e em “Adicionar à Tela de Início”.';
  if (/Firefox/.test(u)) return 'O Firefox pode não instalar aplicativos. Abra este endereço no Chrome.';
  return 'No Chrome ou no Edge: abra o menu do navegador e escolha “Instalar” ou “Adicionar à tela inicial”.';
}

/** `curto`: na tela inicial, só aparece quando o navegador deixa instalar com um toque. */
export function Instalar({ curto }: { curto?: boolean }) {
  const [, muda] = useState(0);
  useEffect(() => { const f = () => muda((x) => x + 1); ouvintes.add(f); return () => { ouvintes.delete(f); }; }, []);
  if (comoApp() || window.top !== window) return null;
  if (curto && !convite) return null;
  const botao = <button className={curto ? '' : 'principal'} onClick={async () => { const c = convite; convite = null; await c.prompt(); await c.userChoice.catch(() => {}); avisar(); }}>Instalar neste aparelho</button>;
  if (curto) return <div className="cartao destaque"><p>Instale o app para abrir pelo ícone, também sem internet.</p>{botao}</div>;
  return <fieldset><legend>Instalar o aplicativo</legend><p>Com o app instalado, você abre pelo ícone, também sem internet.</p>
    {instalado ? <p className="aviso" role="status">Instalado. Procure o ícone da capivara entre os seus aplicativos.</p> : convite ? botao : <><p>{passos()}</p><p className="nota">Se a opção não aparecer, saia do modo secreto ou anônimo do navegador e abra o endereço de novo.</p></>}</fieldset>;
}
