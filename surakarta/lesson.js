/* The first lesson: three taps on a small board of its own. Step, capture around a loop, and the long way round. Skippable, and replayable from the rules. */
(function () {
  'use strict';
  const R = SurakartaRules, { el } = Cozy, EMPTY = '.'.repeat(R.CELLS), put = (pieces) => { const b = [...EMPTY]; for (const [i, c] of pieces) b[i] = c; return b.join(''); };
  const PARTS = [
    { board: put([[26, 'a']]), only: (b) => R.stepsFrom(b, 26), say: 'Tap your red piece, then one of the dots. A piece steps one crossing, in any direction.', after: 'That is a step. Captures work in a different way.' },
    { board: put([[26, 'a'], [13, 'b']]), only: (b) => R.capturesFrom(b, 26), say: 'To capture, slide along a colored line, go around a loop, and land on an enemy. Tap your piece, then the ringed one.', after: 'Around the loop and out! Nothing may stand in the way.' },
    { board: put([[21, 'a'], [15, 'b']]), only: (b) => R.capturesFrom(b, 21), say: 'An enemy right beside you? Go the long way, around the large loop. Your own crossing counts as empty.', after: 'The long way round. No loop, no capture.' },
  ];
  let open = false;
  /** Shows the lesson. Resolves when it is closed, finished or not. */
  const start = async () => {
    if (open) return; open = true;
    const mat = el('div', { class: 'mat' }), text = el('p', { class: 'teach', 'aria-live': 'polite' }), pips = el('div', { class: 'pips', 'aria-hidden': 'true' }, PARTS.map(() => el('i'))), body = el('div', { class: 'lesson' }, text, mat, pips), board = new SurakartaBoard(mat), stop = new AbortController();
    const closed = Cozy.dialog({ title: 'Surakarta in one minute', body, actions: [{ label: 'Skip the lesson', value: null }] }).then(() => { stop.abort(); return 'closed'; });
    const teach = async () => {
      for (const [n, part] of PARTS.entries()) {
        board.reset(); board.settle(part.board); text.textContent = part.say; [...pips.children].forEach((p, i) => p.classList.toggle('on', i <= n));
        const m = await board.ask({ board: part.board, side: 0 }, { signal: stop.signal, only: part.only(part.board) }); if (stop.signal.aborted) return;
        if (m.steps) await board.capture(m); else await board.step(m.from, m.to); if (stop.signal.aborted) return; text.textContent = part.after; Cozy.sound('good'); await Cozy.sleep(Cozy.ms(1500)); if (stop.signal.aborted) return;
      }
      text.textContent = 'That is Surakarta. Capture every enemy piece, or have more pieces left when the game ends.'; const b = body.closest('dialog')?.querySelector('.actions .btn'); if (b) { b.textContent = 'Let’s play'; b.classList.add('primary'); b.focus(); }
    };
    await Promise.race([closed, teach().then(() => closed)]); Cozy.store.set('surakarta:taught', true); open = false;
  };
  window.SurakartaLesson = { start, PARTS };
})();
