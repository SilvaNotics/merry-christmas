import '@fontsource/italiana/400.css';
import '@fontsource/zcool-xiaowei/chinese-simplified-400.css';
import '@fontsource/karla/500.css';
import '@fontsource/noto-sans-sc/chinese-simplified-400.css';
import './styles.css';

import { byId } from './core/dom';
import { Experience } from './experience/Experience';
import { World } from './experience/World';
import { UI } from './ui/UI';

const app = byId('app');
const loader = byId('loader');
const sceneRoot = byId('scene-root');
const fallback = byId('render-fallback');

let revealed = false;

function revealShell(): void {
  if (revealed) return;
  revealed = true;
  app.dataset.ready = 'true';
  loader.classList.add('is-leaving');
  window.setTimeout(() => loader.remove(), 700);
}

function showFallback(reason: unknown): void {
  console.warn('[winter-window] live 3D is unavailable; showing the static keepsake.', reason);
  sceneRoot.style.display = 'none';
  fallback.hidden = false;
  revealShell();
}

async function boot(): Promise<void> {
  const fonts = Promise.allSettled([
    document.fonts.load('400 32px Italiana'),
    document.fonts.load('400 32px "ZCOOL XiaoWei"'),
    document.fonts.load('500 16px Karla'),
    document.fonts.load('400 16px "Noto Sans SC"'),
  ]).then(() => document.fonts.ready);
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 1800));
  await Promise.race([fonts, timeout]);

  try {
    const experience = await Experience.mount(sceneRoot, (context) => new World(context));
    window.__EXPERIENCE__ = experience;
    const ui = new UI(experience);
    window.__EXPERIENCE_UI__ = ui;
    experience.start();
    window.requestAnimationFrame(() => window.requestAnimationFrame(revealShell));
  } catch (error) {
    const ui = new UI(null);
    window.__EXPERIENCE_UI__ = ui;
    showFallback(error);
  }
}

void boot();
