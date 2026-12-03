// "Flag this spot" (desktop only): F saves the current camera, a small picture and a note; L lists the flags, which are
// sent to the project in one action (dev server) or taken away as one HTML file or as chat text. Nothing here runs per
// frame: main.ts calls capture() right after the render of the one frame that follows an F press.
import '../styles/spotflags.css';
import type * as THREE from 'three';
import type { SavedView } from '../player/FlyMode.ts';
import { CATEGORIES, NOTE_MAX, buildFlag, categoryLabel, cleanNote, conditionsText, dateText, htmlReport, markdownList, num, viewFromCamera } from './record.ts';
import type { Category, FlagMode, SpotFlag } from './record.ts';
import { FlagStore } from './store.ts';

export const THUMB_WIDTH = 480;

export interface FlagHost {
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  /** Terrain height under (x, z). */
  ground: (x: number, z: number) => number;
  /** False while the game is not running or something else has the screen. */
  canOpen: () => boolean;
  /** Stop (true) or continue (false) the game while a flag window is open. */
  hold: (on: boolean) => void;
  info: () => { hour: number; rain: number; quality: string; mode: FlagMode; render: string };
  viewUrl: (v: SavedView) => string;
  goView: (v: SavedView) => boolean;
  toast: (text: string) => void;
}

type Window_ = 'note' | 'list' | null;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: { id?: string; cls?: string; text?: string; title?: string } = {}): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (props.id) e.id = props.id;
  if (props.cls) e.className = props.cls;
  if (props.text) e.textContent = props.text;
  if (props.title) e.title = props.title;
  return e;
};
const button = (text: string, fn: () => void, props: { id?: string; cls?: string; title?: string } = {}): HTMLButtonElement => {
  const b = el('button', { ...props, text });
  b.type = 'button';
  b.addEventListener('click', () => { b.blur(); fn(); });
  return b;
};

/** The dev server writes into the project only for this computer's own browser. */
const canSend = (): boolean => !!import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export class FlagSpots {
  /** Set by the F key: capture() is wanted after the next render. */
  wanted = false;
  window: Window_ = null;
  flags: SpotFlag[] = [];
  readonly store = new FlagStore();

  private host: FlagHost;
  private root: HTMLElement;
  private draft: SpotFlag | null = null;
  private category: Category = 'building';
  private hadLock = false;
  private thumbCanvas: HTMLCanvasElement | null = null;
  private noteInput: HTMLInputElement | null = null;
  private status = '';
  private listBtn: HTMLButtonElement | null = null;
  /** Ready once the stored flags have been read. */
  readonly loaded: Promise<void>;

  constructor(host: FlagHost) {
    this.host = host;
    this.root = el('div', { id: 'spot-flags', cls: 'hidden' });
    this.root.addEventListener('mousedown', (e) => e.stopPropagation());
    document.body.append(this.root);
    this.mountFlyButtons();
    window.addEventListener('keydown', (e) => {
      if (this.window || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input,textarea,select')) return;
      if (e.code === 'KeyF') { e.preventDefault(); this.request(); }
      else if (e.code === 'KeyL') { e.preventDefault(); void this.openList(); }
    });
    this.loaded = this.reload();
  }

  private mountFlyButtons(): void {
    const after = document.getElementById('op-exit')?.parentElement;
    if (!after) return;
    const row = el('div', { cls: 'op-row' });
    this.listBtn = button('Flags (L)', () => void this.openList(), { id: 'op-flags', title: 'List the flagged spots and send them (L)' });
    row.append(button('Flag spot (F)', () => this.request(), { id: 'op-flag', title: 'Mark this view as something to fix (F)' }), this.listBtn);
    after.after(row);
  }

  /** Flags not yet sent to the project. */
  get pending(): number {
    return this.flags.filter((f) => !f.sentAt).length;
  }

  private async reload(): Promise<void> {
    this.flags = await this.store.all();
    this.badge();
  }

  private badge(): void {
    if (!this.listBtn) return;
    this.listBtn.textContent = this.pending ? `Flags (L) · ${this.pending}` : 'Flags (L)';
    this.listBtn.dataset.pending = String(this.pending);
  }

  /** F: capture the next rendered frame. */
  request(): void {
    if (!this.window && this.host.canOpen()) this.wanted = true;
  }

  /** Call in the same task as the render, so the drawing buffer is still valid. */
  capture(): void {
    this.wanted = false;
    if (this.window || !this.host.canOpen()) return;
    const { canvas, camera } = this.host;
    const c = (this.thumbCanvas ??= document.createElement('canvas'));
    c.width = Math.min(THUMB_WIDTH, canvas.width);
    c.height = Math.max(1, Math.round((c.width * canvas.height) / canvas.width));
    let thumb = '';
    try {
      c.getContext('2d')!.drawImage(canvas, 0, 0, c.width, c.height);
      thumb = c.toDataURL('image/jpeg', 0.8);
    } catch (e) { console.warn('Flag picture not captured', e); }
    const info = this.host.info();
    const m = camera.matrixWorld.elements; // the camera looks along its -Z axis
    const len = Math.hypot(m[8], m[9], m[10]) || 1;
    const view = viewFromCamera(camera.position, { x: -m[8] / len, y: -m[9] / len, z: -m[10] / len }, camera.fov, this.host.ground(camera.position.x, camera.position.z), info.render);
    this.draft = buildFlag({ view, link: this.host.viewUrl(view), hour: info.hour, rain: info.rain, quality: info.quality, mode: info.mode, thumb, category: this.category });
    this.openNote();
  }

  // ---- windows -------------------------------------------------------------------------------------------------

  /** While a window is open no key reaches the game (typing must not move anything). */
  private keys = (e: KeyboardEvent): void => {
    e.stopImmediatePropagation();
    const target = e.target as HTMLElement;
    const typing = !!target.closest?.('#spot-flags input, #spot-flags textarea, #spot-flags select');
    if (e.isComposing) return;
    if (e.code === 'Escape') { e.preventDefault(); this.close(); }
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && this.window === 'note' && target === this.noteInput) { e.preventDefault(); if (!e.repeat) void this.saveDraft(); }
    else if (e.code === 'Enter' && this.window === 'list' && typing) target.blur();
    else if (e.code === 'KeyL' && this.window === 'list' && !typing && !e.repeat) { e.preventDefault(); this.close(); }
  };

  private show(kind: 'note' | 'list'): void {
    if (!this.window) {
      this.hadLock = !!document.pointerLockElement;
      window.addEventListener('keydown', this.keys, true);
      this.host.hold(true);
    }
    this.window = kind;
    this.root.className = `spot-${kind}`;
  }

  close(): void {
    if (!this.window) return;
    (document.activeElement as HTMLElement | null)?.blur?.(); // a note still being edited is saved
    const relock = this.window === 'note' && this.hadLock;
    this.window = null;
    this.draft = null;
    this.noteInput = null;
    this.status = '';
    this.root.className = 'hidden';
    this.root.replaceChildren();
    window.removeEventListener('keydown', this.keys, true);
    this.host.hold(false);
    // Back to mouse look, where the browser allows it (otherwise the next click on the view does it).
    if (relock) void Promise.resolve((this.host.canvas as { requestPointerLock?: () => unknown }).requestPointerLock?.()).catch(() => {});
  }

  private openNote(): void {
    const draft = this.draft!;
    this.show('note');
    const card = el('div', { cls: 'spot-card panel' });
    const img = el('img', { cls: 'spot-preview' });
    img.src = draft.thumb;
    img.alt = 'The flagged view';
    const input = el('input', { id: 'spot-note-text' });
    input.type = 'text';
    input.maxLength = NOTE_MAX;
    input.placeholder = 'What is wrong here? (e.g. this row is 3 storeys, green)';
    input.autocomplete = 'off';
    this.noteInput = input;
    const chips = el('div', { cls: 'spot-chips' });
    for (const [id, label] of CATEGORIES) {
      const b = button(label, () => {
        this.category = draft.category = id;
        for (const c of chips.children) c.classList.toggle('active', c === b);
        input.focus();
      }, { cls: id === draft.category ? 'active' : '' });
      b.dataset.category = id;
      chips.append(b);
    }
    const actions = el('div', { cls: 'spot-actions' });
    actions.append(el('span', { cls: 'spot-hint', text: 'Enter saves · Esc cancels' }), button('Cancel', () => this.close(), { id: 'spot-cancel' }), button('Save flag', () => void this.saveDraft(), { id: 'spot-save', cls: 'primary' }));
    card.append(el('div', { cls: 'spot-title', text: 'FLAG THIS SPOT' }), img, input, chips, actions);
    this.root.replaceChildren(card);
    input.focus();
  }

  private async saveDraft(): Promise<void> {
    const flag = this.draft;
    if (!flag) return;
    this.draft = null;
    flag.note = cleanNote(this.noteInput?.value ?? '');
    this.flags = [...this.flags, flag];
    this.badge();
    this.close();
    const stored = await this.store.put(flag);
    this.host.toast(stored ? `Spot flagged · ${this.pending} to send (L)` : 'Flagged for this visit only: the browser could not store it. Send it before reloading.');
  }

  async openList(): Promise<void> {
    if (this.window || !this.host.canOpen()) return;
    this.show('list');
    await this.loaded;
    await this.reload();
    if (this.window === 'list') this.renderList();
  }

  private renderList(): void {
    const scroll = this.root.querySelector('.spot-items')?.scrollTop ?? 0;
    const card = el('div', { cls: 'spot-card panel' });
    const head = el('div', { cls: 'spot-head' });
    head.append(el('div', { id: 'spot-count', cls: 'spot-title', text: `FLAGGED SPOTS · ${this.flags.length} (${this.pending} to send)` }), button('Close (Esc)', () => this.close(), { id: 'spot-close' }));
    const items = el('div', { cls: 'spot-items' });
    this.flags.forEach((f, i) => items.append(this.row(f, i)));
    if (!this.flags.length) items.append(el('p', { cls: 'spot-empty', text: 'No flags yet. Press F while looking at something that is wrong.' }));
    const actions = el('div', { cls: 'spot-actions' });
    const none = !this.flags.length;
    const send = button(this.pending || none ? `Send to project (${this.pending})` : `Send again (${this.flags.length})`, () => void this.send(send), { id: 'spot-send', cls: 'primary', title: 'Write them to docs/flags in the project' });
    const download = button('Download all', () => this.download(), { id: 'spot-download', title: 'One self-contained HTML file with the pictures' });
    const copy = button('Copy all as text', () => void this.copy(), { id: 'spot-copy', title: 'Notes, coordinates and view links, for pasting into a chat' });
    send.disabled = download.disabled = copy.disabled = none;
    if (canSend()) actions.append(send); else download.classList.add('primary');
    actions.append(download, copy);
    const sent = this.flags.filter((f) => f.sentAt);
    if (sent.length) actions.append(button(`Clear sent (${sent.length})`, () => void this.remove(sent.map((f) => f.id)), { id: 'spot-clear-sent' }));
    const clear = button('Clear all', () => {
      if (window.confirm(`Delete all ${this.flags.length} flags? ${this.pending} of them have not been sent.`)) void this.remove(this.flags.map((f) => f.id));
    }, { id: 'spot-clear', cls: 'danger' });
    clear.disabled = none;
    actions.append(clear);
    const status = el('div', { id: 'spot-status', cls: 'spot-hint', text: this.status });
    status.setAttribute('role', 'status');
    card.append(head, items, status, actions);
    this.root.replaceChildren(card);
    items.scrollTop = scroll;
  }

  private row(f: SpotFlag, i: number): HTMLElement {
    const row = el('div', { cls: 'spot-item' });
    row.dataset.id = f.id;
    const img = el('img');
    img.src = f.thumb;
    img.alt = `Flag ${num(i)}`;
    const body = el('div', { cls: 'spot-body' });
    const top = el('div', { cls: 'spot-line' });
    const select = el('select');
    select.title = 'Category';
    for (const [id] of CATEGORIES) { const o = el('option', { text: categoryLabel(id) }); o.value = id; select.append(o); }
    select.value = f.category;
    const note = el('input', { cls: 'spot-note-edit' });
    note.type = 'text';
    note.maxLength = NOTE_MAX;
    note.value = f.note;
    note.placeholder = '(no note)';
    // An edited flag has to be sent again.
    const edit = () => {
      const category = select.value as Category, text = cleanNote(note.value);
      if (category === f.category && text === f.note) return;
      f.category = category;
      f.note = text;
      delete f.sentAt;
      this.badge();
      void this.store.put(f);
    };
    select.addEventListener('change', edit);
    note.addEventListener('change', edit);
    top.append(el('b', { text: num(i) }), select, note);
    const meta = el('div', { cls: 'spot-meta', text: `${f.lat.toFixed(5)}, ${f.lon.toFixed(5)} · ${conditionsText(f)}${f.sentAt ? ' · sent' : ''}` });
    const tools = el('div', { cls: 'spot-line' });
    const del = button('Delete', () => {
      if (del.dataset.sure) void this.remove([f.id]);
      else { del.dataset.sure = '1'; del.textContent = 'Really delete?'; del.classList.add('danger'); }
    }, { cls: 'spot-delete' });
    tools.append(button('Go there', () => {
      this.close();
      if (!this.host.goView(f.view)) this.host.toast('Cannot move the camera right now');
    }, { cls: 'spot-go' }), del);
    body.append(top, meta, tools);
    row.append(img, body);
    return row;
  }

  private async remove(ids: string[]): Promise<void> {
    const gone = new Set(ids);
    this.flags = this.flags.filter((f) => !gone.has(f.id));
    this.badge();
    this.status = (await this.store.remove(ids)) ? '' : 'The browser could not delete the stored copy.';
    if (this.window === 'list') this.renderList();
  }

  private say(text: string): void {
    this.status = text;
    const s = this.root.querySelector('#spot-status');
    if (s) s.textContent = text;
  }

  private async send(btn: HTMLButtonElement): Promise<void> {
    const list = this.pending ? this.flags.filter((f) => !f.sentAt) : this.flags;
    btn.disabled = true;
    this.say(`Sending ${list.length}…`);
    try {
      const res = await fetch(new URL('__flags', location.href.split('?')[0]), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ flags: list }) });
      const type = res.headers.get('content-type') ?? '';
      const body = type.includes('json') ? await res.json() as { folder?: string; count?: number; error?: string } : {};
      if (!res.ok || !body.folder) throw new Error(body.error ?? 'this server cannot receive flags (restart "npm run dev")');
      const at = new Date().toISOString();
      for (const f of list) { f.sentAt = at; await this.store.put(f); }
      this.status = `Sent ${body.count} to ${body.folder}. "Clear sent" removes them from this list.`;
    } catch (e) {
      this.status = `Not sent: ${e instanceof Error ? e.message : e}. "Download all" works without the server.`;
    }
    this.badge();
    if (this.window === 'list') this.renderList();
  }

  private download(): void {
    const now = new Date().toISOString();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([htmlReport(this.flags, now)], { type: 'text/html' }));
    a.download = `kuching3d-flags-${dateText(now).replace(/[: ]/g, '-')}.html`; // local time, like the batch folders
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    this.say(`Saved ${a.download} to your downloads.`);
  }

  private async copy(): Promise<void> {
    const text = markdownList(this.flags);
    try {
      await navigator.clipboard.writeText(text);
      this.say(`Copied ${this.flags.length} flags as text.`);
    } catch {
      // No clipboard (permission or an insecure address): show the text, selected, to copy by hand.
      const box = el('textarea', { cls: 'spot-text' });
      box.value = text;
      box.readOnly = true;
      this.root.querySelector('.spot-items')?.replaceChildren(box);
      box.select();
      this.say('Press Ctrl+C to copy the text.');
    }
  }
}
