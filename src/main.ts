import '@fontsource/italiana/400.css';
import '@fontsource/zcool-xiaowei/chinese-simplified-400.css';
import '@fontsource/karla/400.css';
import '@fontsource/karla/500.css';
import '@fontsource/karla/600.css';
import '@fontsource/noto-sans-sc/chinese-simplified-400.css';
import './styles.css';

import { byId } from './core/dom';

const app = byId('app');
const loader = byId('loader');

function revealShell(): void {
  if (app.dataset.ready === 'true') return;
  app.dataset.ready = 'true';
  loader.classList.add('is-leaving');
  window.setTimeout(() => loader.remove(), 900);
}

const fontsReady = Promise.race([
  document.fonts.ready,
  new Promise<void>((resolve) => window.setTimeout(resolve, 1600)),
]);

void fontsReady.then(() => {
  window.requestAnimationFrame(() => window.setTimeout(revealShell, 550));
});

