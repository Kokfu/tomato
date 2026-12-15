import { getFlags } from '../flags.ts';
import { ARRIVAL, HOLD, VIEW, bearing, lookCue, stepWalk } from './firstWalkRoute.ts';
import type { WalkState } from './firstWalkRoute.ts';
import '../styles/firstWalk.css';

const set = (el: HTMLElement, s: string) => { if (el.textContent !== s) el.textContent = s; };

export function createFirstWalk() {
  let state: WalkState = { step: 'off', seconds: 0 };
  const { m5, m7, econ } = getFlags();
  let routeLength = 0;
  const hud = document.getElementById('hud')!;
  const panel = document.createElement('section');
  panel.id = 'first-walk';
  panel.setAttribute('aria-label', 'Waterfront walk');
  panel.innerHTML = `
    <span class="fw-dial" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M12 2 21 21 12 17 3 21Z"/></svg>
      <svg viewBox="0 0 24 24"><path d="m4 12 5 5L20 6" stroke="currentColor" stroke-width="3" fill="none"/></svg>
    </span>
    <div class="fw-copy">
      <div class="fw-meta"></div>
      <strong></strong>
      <div class="fw-cue" role="status"></div>
    </div>
    <button id="first-walk-skip" type="button" aria-keyshortcuts="Q"></button>
    <div class="fw-track" aria-hidden="true"></div>`;
  const arrow = panel.querySelector('svg')!;
  const meta = panel.querySelector<HTMLElement>('.fw-meta')!;
  const title = panel.querySelector('strong')!;
  const cue = panel.querySelector<HTMLElement>('.fw-cue')!;
  const track = panel.querySelector<HTMLElement>('.fw-track')!;
  const skip = panel.querySelector('button')!;
  const key = (e: KeyboardEvent) => {
    if (e.code !== 'KeyQ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || panel.hidden) return;
    if ((e.target as HTMLElement | null)?.closest?.('input,textarea,select,[contenteditable]')) return;
    stop();
  };
  function stop() {
    if (!panel.isConnected) return;
    state = { step: 'off', seconds: 0 };
    panel.remove();
    hud.classList.remove('guiding-walk');
    window.removeEventListener('keydown', key);
  }
  skip.addEventListener('click', stop);
  // Enter belongs to interact, Space to jump. Neither should also fire when activating Skip.
  skip.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'Space') e.stopPropagation();
  });

  function start() {
    state = { step: 'walk', seconds: 0 };
    routeLength = 0;
    panel.hidden = true;
    hud.append(panel);
    window.addEventListener('keydown', key);
  }

  function update(x: number, z: number, yaw: number, visible: boolean, pitch = 0, dt = 1 / 60) {
    if (state.step === 'off') return;
    if (!visible) {
      panel.hidden = true;
      hud.classList.remove('guiding-walk');
      return;
    }
    // A chosen map route has priority over the optional walk.
    const nav = document.getElementById('nav-hint');
    if (nav && !nav.classList.contains('hidden')) return stop();
    state = stepWalk(state, x, z, yaw, pitch, dt);
    const step = state.step;
    if (step === 'off') return stop();
    if (panel.hidden) {
      panel.hidden = false;
      hud.classList.add('guiding-walk');
    }
    if (panel.dataset.step !== step) panel.dataset.step = step;
    const touch = document.body.classList.contains('touch');
    let degrees = 0, progress = 0;
    if (step === 'walk') {
      const distance = Math.hypot(VIEW.x - x, VIEW.z - z);
      if (!routeLength) routeLength = distance;
      const angle = bearing(x, z, yaw, VIEW);
      const straight = Math.abs(angle) < 0.45 && Math.abs(Math.sin(angle) * distance) < ARRIVAL * 0.94;
      degrees = straight ? 0 : Math.round(angle * 180 / Math.PI);
      set(meta, '1 / 2   ·   ' + Math.ceil(distance) + ' m');
      set(title, 'River view');
      set(cue, straight ? (touch ? 'Left stick up' : 'Hold W to walk') : (touch ? 'Steer left stick' : 'WASD to steer'));
      progress = Math.max(0, 1 - (distance - ARRIVAL) / Math.max(0.1, routeLength - ARRIVAL)) * 0.5;
    } else if (step === 'look') {
      const dir = lookCue(x, z, yaw, pitch);
      degrees = { right: 90, left: -90, up: 0, down: 180, hold: 0 }[dir];
      set(meta, '2 / 2   ·   Look');
      set(title, 'Find gold roof');
      const gesture = touch ? 'Swipe ' : document.pointerLockElement ? 'Mouse ' : 'Drag ';
      set(cue, dir === 'hold' ? 'Hold the view' : gesture + dir);
      progress = 0.5 + state.seconds / HOLD * 0.5;
    } else {
      set(meta, 'Walk complete');
      set(title, 'Sarawak DUN');
      set(cue, m5 && m7 && econ ? (touch ? 'Phone → Nearby activities' : 'T → Nearby activities') : 'State Assembly');
      progress = 1;
    }
    set(skip, (step === 'done' ? 'Done' : 'Skip') + (touch ? '' : ' · Q'));
    arrow.style.transform = 'rotate(' + degrees + 'deg)';
    track.style.transform = 'scaleX(' + progress.toFixed(3) + ')';
  }

  return { start, stop, update, get active() { return state.step !== 'off'; } };
}
