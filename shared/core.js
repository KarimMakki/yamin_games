/* Pure helpers that work in the browser and in Node. rules.js and ai.js may use these and nothing else from shared/. */
(function (root) {
  'use strict';
  /** Seeded random numbers: rng(5)() is always the same sequence. Returns 0 <= x < 1. */
  const rng = (seed) => {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  /** New shuffled copy. random is a function such as rng(seed). */
  const shuffle = (list, random) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  /**
   * Keeps long computer thinking from freezing the page:
   *   const breathe = breather(); for (...) { ...; await breathe(); }
   * It only really pauses once every `ms` milliseconds, so call it often.
   */
  const breather = (ms = 10) => {
    let t = Date.now();
    return () => (Date.now() - t < ms ? undefined : new Promise((r) => setTimeout(() => { t = Date.now(); r(); }, 0)));
  };
  const api = { rng, shuffle, breather };
  if (typeof module !== 'undefined') module.exports = api;
  else Object.assign((root.Cozy = root.Cozy || {}), api);
})(typeof window === 'undefined' ? globalThis : window);
