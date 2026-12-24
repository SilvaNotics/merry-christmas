import { byId, queryAll } from '../core/dom';
import { safeStorage } from '../core/storage';
import type { Experience } from '../experience/Experience';
import { MusicBox } from './MusicBox';
import { downloadPostcard } from './Postcard';

export const WISH_STORAGE_KEY = 'qichuang.v1.wishes';
export const MAX_STORED_WISHES = 8;
export const ANONYMOUS_NAME = 'A passer-by';

const SEAL_COLORS = ['#9d332d', '#2f5f48', '#a27d41'];

interface StoredWish {
  name: string;
  text: string;
  color: string;
  at: number;
}

function sanitiseWishes(value: unknown): StoredWish[] {
  if (!Array.isArray(value)) return [];
  const out: StoredWish[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Partial<StoredWish>;
    if (typeof record.text !== 'string' || !record.text.trim()) continue;
    const storedName = typeof record.name === 'string' ? record.name.trim().slice(0, 10) : '';
    const name = !storedName || storedName === '路过的人' ? ANONYMOUS_NAME : storedName;
    out.push({
      name,
      text: record.text.trim().slice(0, 48),
      color: typeof record.color === 'string' ? record.color : SEAL_COLORS[0],
      at: typeof record.at === 'number' ? record.at : 0,
    });
  }
  return out.slice(-MAX_STORED_WISHES);
}

export class UI {
  readonly #experience: Experience | null;
  readonly #music: MusicBox;
  readonly #home = byId<HTMLButtonElement>('home');
  readonly #shots = byId<HTMLElement>('shots');
  readonly #dots = queryAll<HTMLButtonElement>('.view-dot');
  readonly #musicToggle = byId<HTMLButtonElement>('music-toggle');
  readonly #snowShake = byId<HTMLButtonElement>('snow-shake');
  readonly #postcardButton = byId<HTMLButtonElement>('postcard-button');
  readonly #wishOpen = byId<HTMLButtonElement>('wish-open');
  readonly #hint = byId<HTMLElement>('hint');
  readonly #toast = byId<HTMLElement>('toast');
  readonly #wishDialog = byId<HTMLDialogElement>('wish-dialog');
  readonly #wishForm = byId<HTMLFormElement>('wish-form');
  readonly #wishName = byId<HTMLInputElement>('wish-name');
  readonly #wishText = byId<HTMLTextAreaElement>('wish-text');
  readonly #wishCount = byId<HTMLElement>('wish-count');
  readonly #wishError = byId<HTMLElement>('wish-error');

  #wishes: StoredWish[];
  #toastTimer = 0;
  #hintTimer = 0;
  #snowClassTimer = 0;
  #lastToast = { text: '', at: 0 };
  #musicBusy = false;
  #postcardBusy = false;

  constructor(experience: Experience | null) {
    this.#experience = experience;
    this.#music = new MusicBox();
    this.#wishes = sanitiseWishes(safeStorage.get<unknown>(WISH_STORAGE_KEY, []));
    this.#restoreWishes();
    this.#bindEvents();
    this.#setActiveShot(experience?.getShotIndex() ?? 0);
    this.#hintTimer = window.setTimeout(() => this.#hideHint(), 10_000);
  }

  #restoreWishes(): void {
    const world = this.#experience?.world;
    if (!world?.addWishTag) return;
    for (const wish of this.#wishes) {
      world.addWishTag({ name: wish.name, text: wish.text, color: wish.color });
    }
  }

  #bindEvents(): void {
    this.#home.addEventListener('click', () => {
      if (!this.#experience) return;
      this.#experience.setShot(0);
      this.#setActiveShot(0);
      this.#hideHint();
    });
    for (const dot of this.#dots) {
      dot.addEventListener('click', () => {
        if (!this.#experience) return;
        this.#experience.setShot(Number(dot.dataset.shot ?? 0));
        this.#setActiveShot(Number(dot.dataset.shot ?? 0));
        this.#hideHint();
      });
    }
    this.#shots.addEventListener('keydown', (event) => this.#onShotsKey(event));
    this.#musicToggle.addEventListener('click', () => void this.#onMusicToggle());
    this.#snowShake.addEventListener('click', () => this.#onSnowShake());
    this.#postcardButton.addEventListener('click', () => void this.#onPostcard());
    this.#wishOpen.addEventListener('click', () => this.#openWishDialog());
    byId<HTMLButtonElement>('fallback-wish').addEventListener('click', () => this.#openWishDialog());
    for (const button of queryAll<HTMLButtonElement>('[data-wish-close]')) {
      button.addEventListener('click', () => this.#wishDialog.close('cancel'));
    }
    this.#wishDialog.addEventListener('click', (event) => {
      if (event.target === this.#wishDialog) this.#wishDialog.close('cancel');
    });
    this.#wishText.addEventListener('input', () => {
      this.#updateWishCount();
      this.#setWishError('');
    });
    this.#wishForm.addEventListener('submit', (event) => this.#submitWish(event));
    window.addEventListener('experience:shot', (event) => {
      const index = (event as CustomEvent<{ index: number }>).detail?.index;
      if (typeof index === 'number') this.#setActiveShot(index);
    });
    window.addEventListener('experience:interact', () => this.#hideHint());
    window.addEventListener('experience:shake', () => this.#onSceneShake());
  }

  #setActiveShot(index: number): void {
    this.#dots.forEach((dot, i) => {
      if (i === index) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }

  #onShotsKey(event: KeyboardEvent): void {
    const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const current = Math.max(0, this.#dots.indexOf(document.activeElement as HTMLButtonElement));
    let next = current;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current + this.#dots.length - 1) % this.#dots.length;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % this.#dots.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = this.#dots.length - 1;
    const target = this.#dots[next];
    if (target) {
      target.focus({ preventScroll: true });
      target.click();
    }
  }

  async #onMusicToggle(): Promise<void> {
    if (this.#musicBusy) return;
    this.#musicBusy = true;
    try {
      const playing = await this.#music.toggle();
      this.#musicToggle.setAttribute('aria-pressed', String(playing));
      this.#musicToggle.setAttribute('aria-label', playing ? 'Stop the music box' : 'Play the music box');
      this.#showToast(playing ? 'Music box wound.' : 'Music box stopped.', 1400);
    } catch (error) {
      console.warn('[music-box] Web Audio is unavailable.', error);
      this.#showToast('This browser cannot play sound right now.');
    } finally {
      this.#musicBusy = false;
    }
  }

  #onSnowShake(): void {
    if (!this.#experience) {
      this.#showToast('Snow cannot fall in this scene right now.');
      return;
    }
    this.#experience.shake(1);
    this.#hideHint();
  }

  #onSceneShake(): void {
    this.#snowShake.classList.remove('is-snowing');
    void this.#snowShake.offsetWidth;
    this.#snowShake.classList.add('is-snowing');
    window.clearTimeout(this.#snowClassTimer);
    this.#snowClassTimer = window.setTimeout(() => this.#snowShake.classList.remove('is-snowing'), 900);
    this.#showToast('Let it snow.', 1400);
  }

  async #onPostcard(): Promise<void> {
    if (this.#postcardBusy) return;
    this.#postcardBusy = true;
    this.#postcardButton.setAttribute('aria-busy', 'true');
    try {
      await downloadPostcard(this.#experience);
      this.#showToast('Postcard saved.', 1800);
    } catch (error) {
      console.warn('[postcard] could not be exported.', error);
      this.#showToast('The postcard could not be saved. Try again.');
    } finally {
      this.#postcardBusy = false;
      this.#postcardButton.removeAttribute('aria-busy');
    }
  }

  #openWishDialog(): void {
    if (this.#wishDialog.open) return;
    this.#wishForm.reset();
    const lastName = this.#wishes.length > 0 ? this.#wishes[this.#wishes.length - 1].name : '';
    this.#wishName.value = lastName === ANONYMOUS_NAME ? '' : lastName;
    this.#setWishError('');
    this.#updateWishCount();
    this.#wishDialog.showModal();
    this.#wishText.focus({ preventScroll: true });
  }

  #submitWish(event: SubmitEvent): void {
    event.preventDefault();
    const text = this.#wishText.value.replace(/\s+/g, ' ').trim().slice(0, 48);
    if (!text) {
      this.#setWishError('Write a wish first.');
      this.#wishText.focus();
      return;
    }
    const rawName = this.#wishName.value.replace(/\s+/g, ' ').trim().slice(0, 10);
    const wish: StoredWish = {
      name: rawName || ANONYMOUS_NAME,
      text,
      color: SEAL_COLORS[this.#wishes.length % SEAL_COLORS.length],
      at: Date.now(),
    };
    const next = [...this.#wishes, wish].slice(-MAX_STORED_WISHES);
    const saved = safeStorage.set(WISH_STORAGE_KEY, next);
    this.#wishes = next;
    this.#experience?.world.addWishTag?.({ name: wish.name, text: wish.text, color: wish.color });
    this.#wishDialog.close('submitted');
    this.#wishForm.reset();
    this.#updateWishCount();
    this.#setWishError('');
    this.#hideHint();
    this.#showToast(saved ? 'Your wish is on the bough.' : 'Wish hung, but this browser would not save it.', saved ? 1800 : 3400);
  }

  #updateWishCount(): void {
    this.#wishCount.textContent = String(this.#wishText.value.length);
  }

  #setWishError(message: string): void {
    this.#wishError.textContent = message;
  }

  #showToast(message: string, duration = 2200): void {
    const now = performance.now();
    if (message === this.#lastToast.text && now - this.#lastToast.at < 450) return;
    this.#lastToast = { text: message, at: now };
    window.clearTimeout(this.#toastTimer);
    this.#toast.textContent = message;
    this.#toast.classList.add('is-visible');
    this.#toastTimer = window.setTimeout(() => {
      this.#toast.classList.remove('is-visible');
    }, duration);
  }

  #hideHint(): void {
    window.clearTimeout(this.#hintTimer);
    this.#hint.classList.add('is-hidden');
  }

  dispose(): void {
    window.clearTimeout(this.#toastTimer);
    window.clearTimeout(this.#hintTimer);
    window.clearTimeout(this.#snowClassTimer);
    this.#music.dispose();
  }
}

declare global {
  interface Window {
    __EXPERIENCE_UI__?: UI;
  }
}
