// Kuching icons Q1-Q3 switch (reports/Kuching history and local icons.md): the bronze crocodiles on the waterfront,
// the real banana fritter cart on Carpenter Street, and the Great Cat's blue eyes and festival outfits.
// Pure (no three.js), safe under node and in a worker.
//
// On by default in a browser; `?icons=0` restores the N2-M4 rendering (the "before" of every comparison): no
// crocodiles, the generic pushcart with an umbrella, the Great Cat with dark eyes and no outfit. Without a `location`
// (node unit tests, tools) it is off, so the pinned tables keep their values.
import { getFlags } from '../../flags.ts';

let override: boolean | null = null;

/** Explicit override (tests). Pass null to follow the URL again. */
export function setIcons(v: boolean | null): void { override = v; }

export function iconsEnabled(): boolean { return override !== null ? override : getFlags().icons; }
