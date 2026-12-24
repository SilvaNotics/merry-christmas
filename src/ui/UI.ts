import { byId, queryAll } from '../core/dom';
import { safeStorage } from '../core/storage';
import type { Experience, SceneHotspot } from '../experience/Experience';
import { MusicBox } from './MusicBox';
import { downloadPostcard } from './Postcard';

export const WISH_STORAGE_KEY = 'qichuang.v1.wishes';
export const MAX_STORED_WISHES = 8;
export const ANONYMOUS_NAME = 'A passer-by';

const SEAL_COLORS = ['#9d332d', '#2f5f48', '#a27d41'];
const HOVER_COPY: Record<SceneHotspot, string> = {
  glass: 'Glass · tap to shake the snow',
  wish: 'Wish tag · click to read',
  crystal: 'Crystal · call down starlight',
  key: 'Winding key · play the carol',
  dial: 'Clock dial · chime the hour',
  fir: 'Wishing fir · wake the lights',
  pond: 'Frozen pond · speed the skaters',
};

interface StoredWish {
  id: string;
  name: string;
  text: string;
  color: string;
  at: number;
}

function sanitiseWishes(value: unknown): StoredWish[] {
  if (!Array.isArray(value)) return [];
  const out: StoredWish[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < value.length; index += 1) {
    const item: unknown = value[index];
    if (!item || typeof item !== 'object') continue;
    const record = item as Partial<StoredWish>;
    if (typeof record.text !== 'string' || !record.text.trim()) continue;
    const at = typeof record.at === 'number' && Number.isFinite(record.at) ? record.at : 0;
    let id =
      typeof record.id === 'string' && record.id.trim()
        ? record.id.trim().slice(0, 64)
        : `legacy-${at.toString(36)}-${index}`;
    while (seen.has(id)) id = `${id}-${out.length}`;
    seen.add(id);
    const storedName = typeof record.name === 'string' ? record.name.trim().slice(0, 10) : '';
    const name = !storedName || storedName === '路过的人' ? ANONYMOUS_NAME : storedName;
    const color =
      typeof record.color === 'string' && SEAL_COLORS.includes(record.color) ? record.color : SEAL_COLORS[0];
    out.push({
      id,
      name,
      text: record.text.trim().slice(0, 48),
      color,
      at,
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
  readonly #sceneTip = byId<HTMLElement>('scene-tip');
  readonly #wishDialog = byId<HTMLDialogElement>('wish-dialog');
  readonly #wishForm = byId<HTMLFormElement>('wish-form');
  readonly #wishName = byId<HTMLInputElement>('wish-name');
  readonly #wishText = byId<HTMLTextAreaElement>('wish-text');
  readonly #wishCount = byId<HTMLElement>('wish-count');
  readonly #wishError = byId<HTMLElement>('wish-error');
  readonly #wishLedgerOpen = byId<HTMLButtonElement>('wish-ledger-open');
  readonly #wishHungCount = byId<HTMLElement>('wish-hung-count');
  readonly #wishLedger = byId<HTMLDialogElement>('wish-ledger');
  readonly #wishList = byId<HTMLOListElement>('wish-list');
  readonly #wishEmpty = byId<HTMLElement>('wish-empty');
  readonly #wishLedgerStatus = byId<HTMLElement>('wish-ledger-status');
  readonly #wishNew = byId<HTMLButtonElement>('wish-new');

  #wishes: StoredWish[];
  #toastTimer = 0;
  #hintTimer = 0;
  #snowClassTimer = 0;
  #lastToast = { text: '', at: 0 };
  #musicBusy = false;
  #postcardBusy = false;
  #tipHotspot: SceneHotspot | null = null;
  #tipText = '';

  constructor(experience: Experience | null) {
    this.#experience = experience;
    this.#music = new MusicBox();
    this.#wishes = sanitiseWishes(safeStorage.get<unknown>(WISH_STORAGE_KEY, []));
    this.#restoreWishes();
    this.#bindEvents();
    window.addEventListener('experience:hover', this.#onHover);
    window.addEventListener('experience:hotspot', this.#onHotspot);
    this.#setActiveShot(experience?.getShotIndex() ?? 0);
    this.#updateHungCount();
    this.#hintTimer = window.setTimeout(() => this.#hideHint(), 10_000);
  }

  #restoreWishes(): void {
    const world = this.#experience?.world;
    if (!world?.addWishTag) return;
    for (const wish of this.#wishes) {
      world.addWishTag(
        { id: wish.id, name: wish.name, text: wish.text, color: wish.color },
        { highlight: false },
      );
    }
  }

  #onHover = (event: Event): void => {
    const detail = (
      event as CustomEvent<{ hotspot: SceneHotspot | 'none'; wishId: string | null; x: number; y: number }>
    ).detail;
    if (!detail || detail.hotspot === 'none' || this.#wishDialog.open || this.#wishLedger.open) {
      this.#hideTip();
      return;
    }
    let copy = HOVER_COPY[detail.hotspot];
    if (detail.hotspot === 'wish' && detail.wishId) {
      const wish = this.#wishes.find((item) => item.id === detail.wishId);
      if (wish) copy = `Wish from ${wish.name} · click to read`;
    }
    if (copy !== this.#tipText) {
      this.#tipHotspot = detail.hotspot;
      this.#tipText = copy;
      this.#sceneTip.textContent = copy;
    }
    this.#sceneTip.classList.add('is-visible');
    const tipWidth = this.#sceneTip.offsetWidth || 220;
    const tipHeight = this.#sceneTip.offsetHeight || 26;
    this.#sceneTip.style.left = `${Math.max(8, Math.min(window.innerWidth - tipWidth - 8, detail.x + 16))}px`;
    this.#sceneTip.style.top = `${Math.max(8, Math.min(window.innerHeight - tipHeight - 8, detail.y + 20))}px`;
  };

  #onHotspot = (event: Event): void => {
    const detail = (event as CustomEvent<{ hotspot: Exclude<SceneHotspot, 'glass'>; wishId: string | null }>).detail;
    const kind = detail?.hotspot;
    if (!kind) return;
    this.#hideHint();
    if (kind === 'wish') {
      if (detail.wishId) this.#showLedger(detail.wishId);
      return;
    }
    if (kind === 'key') {
      void this.#onMusicToggle();
      return;
    }
    if (kind === 'dial') {
      this.#music.chime();
      this.#showToast('The dial chimes the hour.', 1900);
      return;
    }
    if (kind === 'crystal') this.#showToast('Starlight gathers in the crystal.', 1900);
    else if (kind === 'fir') this.#showToast('The fir lights up.', 1600);
    else if (kind === 'pond') this.#showToast('A faster spin across the ice.', 1700);
  };

  #hideTip(): void {
    this.#tipHotspot = null;
    this.#tipText = '';
    this.#sceneTip.classList.remove('is-visible');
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
    for (const button of queryAll<HTMLButtonElement>('[data-ledger-close]')) {
      button.addEventListener('click', () => this.#wishLedger.close('done'));
    }
    this.#wishDialog.addEventListener('click', (event) => {
      if (event.target === this.#wishDialog) this.#wishDialog.close('cancel');
    });
    this.#wishLedger.addEventListener('click', (event) => {
      if (event.target === this.#wishLedger) this.#wishLedger.close('done');
    });
    this.#wishDialog.addEventListener('close', () => this.#clearWishForm());
    this.#wishLedger.addEventListener('close', () => {
      this.#wishLedgerStatus.textContent = '';
    });
    this.#wishLedgerOpen.addEventListener('click', () => {
      this.#showLedger();
    });
    this.#wishNew.addEventListener('click', () => {
      this.#wishLedger.close('new');
      this.#openWishDialog();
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
      if (playing) this.#experience?.windKey();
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
    this.#hideTip();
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
    this.#hideTip();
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

  #clearWishForm(): void {
    this.#wishForm.reset();
    this.#wishName.value = '';
    this.#wishText.value = '';
    this.#setWishError('');
    this.#updateWishCount();
  }

  #openWishDialog(): void {
    if (this.#wishDialog.open) return;
    this.#hideTip();
    // Always start with truly empty, editable fields. Old wishes live in the
    // ledger; they are never injected as values or autofill into this form.
    this.#clearWishForm();
    this.#wishDialog.showModal();
    this.#wishText.focus({ preventScroll: true });
  }

  #newWishId(): string {
    const random =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
    return `wish-${Date.now().toString(36)}-${random}`;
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
      id: this.#newWishId(),
      name: rawName || ANONYMOUS_NAME,
      text,
      color: SEAL_COLORS[this.#wishes.length % SEAL_COLORS.length],
      at: Date.now(),
    };
    const combined = [...this.#wishes, wish];
    const evicted = combined.slice(0, Math.max(0, combined.length - MAX_STORED_WISHES));
    for (const old of evicted) this.#experience?.world.removeWishTag?.(old.id);
    const next = combined.slice(-MAX_STORED_WISHES);
    const saved = safeStorage.set(WISH_STORAGE_KEY, next);
    this.#wishes = next;
    this.#experience?.world.addWishTag?.(
      { id: wish.id, name: wish.name, text: wish.text, color: wish.color },
      { highlight: true },
    );
    const focused = this.#experience?.focusLastWish() ?? false;
    this.#wishDialog.close('submitted');
    this.#clearWishForm();
    this.#updateHungCount();
    this.#hideHint();
    this.#showToast(
      saved
        ? focused ? 'Your wish is on the front bough.' : 'Your wish is on the bough.'
        : 'Wish hung, but this browser would not save it.',
      saved ? 1900 : 3400,
    );
  }

  #updateHungCount(): void {
    this.#wishHungCount.textContent = String(this.#wishes.length);
    this.#wishLedgerOpen.hidden = this.#wishes.length === 0;
  }

  #showLedger(selectedId: string | null = null): void {
    if (this.#wishDialog.open) this.#wishDialog.close('ledger');
    this.#hideTip();
    const selected = this.#wishes.some((wish) => wish.id === selectedId) ? selectedId : null;
    this.#renderLedger(selected);
    this.#wishLedgerStatus.textContent = '';
    if (!this.#wishLedger.open) this.#wishLedger.showModal();
    if (selected) {
      this.#wishList.querySelector<HTMLElement>('.wish-entry.is-current')?.scrollIntoView({ block: 'nearest' });
    }
  }

  #renderLedger(selectedId: string | null): void {
    this.#wishList.replaceChildren();
    const wishes = [...this.#wishes].reverse();
    this.#wishEmpty.hidden = wishes.length > 0;
    this.#wishList.hidden = wishes.length === 0;
    for (const wish of wishes) {
      const item = document.createElement('li');
      item.className = wish.id === selectedId ? 'wish-entry is-current' : 'wish-entry';
      item.dataset.wishId = wish.id;
      const ribbon = document.createElement('span');
      ribbon.className = 'wish-entry__ribbon';
      ribbon.style.backgroundColor = wish.color;
      ribbon.setAttribute('aria-hidden', 'true');
      const text = document.createElement('p');
      text.className = 'wish-entry__text';
      text.textContent = `“${wish.text}”`;
      const row = document.createElement('div');
      row.className = 'wish-entry__row';
      const name = document.createElement('span');
      name.className = 'wish-entry__name';
      name.textContent = `— ${wish.name}`;
      const take = document.createElement('button');
      take.type = 'button';
      take.className = 'wish-take';
      take.dataset.wishRemove = wish.id;
      take.textContent = 'Take down';
      take.setAttribute('aria-label', `Take down the wish from ${wish.name}`);
      take.addEventListener('click', () => this.#takeDownWish(wish.id));
      row.append(name, take);
      item.append(ribbon, text, row);
      this.#wishList.append(item);
    }
  }

  #takeDownWish(id: string): void {
    const wish = this.#wishes.find((item) => item.id === id);
    if (!wish) return;
    const next = this.#wishes.filter((item) => item.id !== id);
    this.#wishes = next;
    this.#experience?.world.removeWishTag?.(id);
    const saved = safeStorage.set(WISH_STORAGE_KEY, next);
    this.#updateHungCount();
    this.#renderLedger(null);
    this.#wishLedgerStatus.textContent = saved
      ? 'Wish taken down.'
      : 'Wish taken down for now. This browser will not remember it.';
    const nextFocus =
      this.#wishList.querySelector<HTMLButtonElement>('.wish-take') ??
      this.#wishLedger.querySelector<HTMLButtonElement>('#wish-ledger-close');
    nextFocus?.focus({ preventScroll: true });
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
    window.removeEventListener('experience:hover', this.#onHover);
    window.removeEventListener('experience:hotspot', this.#onHotspot);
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
