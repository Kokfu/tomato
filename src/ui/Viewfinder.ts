// E6b (PLAN_ECONOMY.md): the phone camera's viewfinder, laid over the game while it is open. Only its buttons take the
// pointer: the view is still turned and the player still walks or drives with the usual controls. No image is made: the
// shutter only asks the photo check (src/play/photo.ts) what is in frame.

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export type SubjectState = 'ok' | 'have' | 'out' | 'none';

export class Viewfinder {
  readonly root: HTMLElement;
  private subject: HTMLElement;
  private count: HTMLElement;
  private flash: HTMLElement;

  constructor(shutter: () => void, close: () => void, touch: boolean) {
    this.root = el('div', 'hidden');
    this.root.id = 'viewfinder';
    this.root.setAttribute('aria-label', 'Camera');
    const frame = el('div', 'vf-frame');
    frame.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 4; i++) frame.append(el('i'));
    frame.append(el('b', 'vf-cross'));
    this.subject = el('div', 'vf-subject', 'No landmark in frame');
    this.subject.id = 'vf-subject';
    this.subject.setAttribute('aria-live', 'polite');
    const bar = el('div', 'vf-bar');
    this.count = el('span', 'vf-count');
    this.count.id = 'vf-count';
    const shoot = el('button', 'vf-shutter');
    shoot.id = 'vf-shutter';
    shoot.type = 'button';
    shoot.title = touch ? 'Take a photo' : 'Take a photo (C)';
    shoot.setAttribute('aria-label', 'Take a photo');
    const x = el('button', 'vf-close', '✕');
    x.id = 'vf-close';
    x.type = 'button';
    x.title = 'Close the camera';
    x.setAttribute('aria-label', 'Close the camera');
    bar.append(this.count, shoot, x);
    this.flash = el('div', 'vf-flash');
    this.root.append(frame, this.subject, bar, this.flash);
    const tap = (b: HTMLButtonElement, fn: () => void) => {
      // (the buttons must not reach the game's look and touch controls underneath)
      for (const type of ['pointerdown', 'mousedown', 'touchstart', 'wheel'] as const) b.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
      b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); fn(); });
    };
    tap(shoot, shutter);
    tap(x, close);
    document.body.append(this.root);
  }

  get open(): boolean { return !this.root.classList.contains('hidden'); }

  show(on: boolean): void {
    this.root.classList.toggle('hidden', !on);
    document.body.classList.toggle('vf-on', on);
  }

  setSubject(text: string, state: SubjectState): void {
    if (this.subject.textContent !== text) this.subject.textContent = text;
    if (this.subject.dataset.state !== state) this.subject.dataset.state = state;
  }

  setCount(text: string): void { if (this.count.textContent !== text) this.count.textContent = text; }

  /** A shot taken: the screen flashes white. (What it found is said by the game's toast.) */
  flashOnce(): void {
    this.flash.classList.remove('go');
    void this.flash.offsetWidth; // (restart the animation)
    this.flash.classList.add('go');
  }
}
