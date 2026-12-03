export interface Reply { id: string; label: string; retry?: string }
export interface Objective {
  id: string; title: string; message: string;
  place?: string; reward?: number;
  replies?: Reply[]; select?: number; hints?: Reply[];
}
export interface Adventure { id: string; version: number; objectives: Objective[] }
export interface Run {
  step: number; started: number; ended: number; earned: number;
  hints: string[]; selections: string[]; methods: string[];
  requestedClues?: string[];
}
export interface Journal {
  id: string; version: number; dismissed: boolean; paid: string[];
  run: Run | null; last: Run | null;
}
export function journal(def: Adventure): Journal {
  return { id: def.id, version: def.version, dismissed: false, paid: [], run: null, last: null };
}
export function begin(j: Journal, now = Date.now()): Run {
  if (!j.run) j.run = { step: 0, started: now, ended: 0, earned: 0, hints: [], selections: [], methods: [] };
  return j.run;
}
export function cancel(j: Journal): void { j.run = null; j.dismissed = true; }

export type Response = { changed: boolean; message: string; reward: number };
/** Only the current objective may advance. Receipts survive cancellation and replay. */
export function respond(def: Adventure, j: Journal, expected: string, action: string, now = Date.now()): Response {
  const result = { changed: false, message: '', reward: 0 };
  const run = j.run, step = run && def.objectives[run.step];
  if (!run || !step || expected !== step.id) return result;
  const hint = step.hints?.find(h => h.id === action);
  if (hint) {
    if (!run.hints.includes(action)) { run.hints.push(action); result.changed = true; }
    result.message = hint.label;
    return result;
  }
  if (step.place) {
    if (action !== 'walk' && action !== 'drive') return result;
    if (!run.methods.includes(action)) run.methods.push(action);
  } else {
    const reply = step.replies?.find(r => r.id === action);
    if (!reply) return result;
    if (reply.retry) { result.message = reply.retry; return result; }
    if (step.select) {
      if (run.requestedClues?.length && !run.requestedClues.includes(action)) {
        result.message = 'Try the two landmarks named in your friend’s challenge.';
        return result;
      }
      if (run.selections.includes(action)) return result;
      run.selections.push(action);
      result.changed = true;
      if (step.replies!.filter(r => run.selections.includes(r.id)).length < step.select) return result;
    }
  }
  if (step.reward && !j.paid.includes(step.id)) {
    j.paid.push(step.id);
    result.reward = step.reward;
    run.earned += step.reward;
  }
  result.changed = true;
  if (++run.step === def.objectives.length) {
    run.ended = Math.max(run.started, now);
    j.last = run;
    j.run = null;
  }
  return result;
}

export function readJournal(def: Adventure, value: unknown): Journal {
  const j = journal(def);
  if (!value || typeof value !== 'object') return j;
  const v = value as Partial<Journal>;
  if (v.id !== def.id || v.version !== def.version) return j;
  const ids = (data: unknown, allowed: string[]) => allowed.filter(id => Array.isArray(data) && data.includes(id));
  j.dismissed = v.dismissed === true;
  j.paid = ids(v.paid, def.objectives.filter(o => o.reward).map(o => o.id));
  const read = (r: Run | null | undefined, done: boolean): Run | null => {
    if (!r || !Number.isSafeInteger(r.started) || r.started < 0 || !Number.isInteger(r.step) ||
      (done ? r.step !== def.objectives.length || !Number.isSafeInteger(r.ended) || r.ended < r.started :
        r.step < 0 || r.step >= def.objectives.length)) return null;
    const max = def.objectives.slice(0, r.step).reduce((n, o) => n + (j.paid.includes(o.id) ? o.reward ?? 0 : 0), 0);
    return { step: r.step, started: r.started, ended: done ? r.ended : 0,
      earned: Number.isFinite(r.earned) ? Math.max(0, Math.min(max, r.earned)) : 0,
      requestedClues: (() => {
        const choices = def.objectives.find(o => o.select);
        const clues = ids(r.requestedClues, choices?.replies?.map(o => o.id) ?? []);
        return clues.length === choices?.select ? clues : undefined;
      })(),
      methods: ids(r.methods, ['walk','drive']),
      hints: ids(r.hints, def.objectives.flatMap(o => o.hints?.map(h => h.id) ?? [])),
      selections: ids(r.selections, def.objectives.flatMap(o => o.select ? o.replies!.map(h => h.id) : [])) };
  };
  j.run = read(v.run, false);
  j.last = read(v.last, true);
  return j;
}

