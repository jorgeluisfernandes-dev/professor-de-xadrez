import { createRoot } from 'react-dom/client';
import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import '@fontsource/atkinson-hyperlegible/latin-ext-400.css';
import '@fontsource/atkinson-hyperlegible/latin-ext-700.css';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import './estilo.css';
import './instalar';
import { App } from './App';
import { memoria } from './nucleo/memoria';
import { carregarExercicios } from './nucleo/curso';

await memoria.abrir();
createRoot(document.getElementById('app')!).render(<App />);
void carregarExercicios().catch(() => {});
if ('serviceWorker' in navigator && import.meta.env.PROD && window.top === window) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('sem modo offline', e));
}
