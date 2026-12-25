/* Picking an animal and a team on the phone. game.js shows it with { view: 'farm' } and gets every change as data. */
(() => {
  const { el } = Cozy, here = document.currentScript.src.replace(/[^/]*$/, ''); let art = window.Farm?.art ? Promise.resolve() : new Promise((done) => { const n = el('script', { src: here + 'art.js' }); n.onload = done; n.onerror = done; document.head.append(n); });
  Phone.view('farm', (root, api) => {
    const title = el('h1'), text = el('p'), teams = el('div', { class: 'farm-teams', role: 'group', 'aria-label': 'Your team' }), cards = el('div', { class: 'farm-cards', role: 'radiogroup', 'aria-label': 'Your animal' }), ready = el('button', { type: 'button', class: 'btn primary farm-ready' });
    root.append(el('div', { class: 'farm' }, el('div', { class: 'farm-say' }, title, text), teams, cards, ready)); let spec = {}, shape = '', nodes = [], sides = [], sent = -1000;
    const pick = (d) => { Cozy.sound('tap'); Phone.buzz(12); api.data(d); }, badge = (t, size) => Farm.art.picture(size, (g) => { g.scale(1.1, 1.1); Farm.art.emblem(g, t); });
    ready.addEventListener('click', () => { const now = performance.now(); if (now - sent < 350) return; sent = now; pick({ ready: !spec.ready }); });
    const build = () => {
      if (!window.Farm?.art || !spec.animals) return; const key = JSON.stringify([spec.animals.map((a) => a.id), spec.team, !!spec.sides]); if (key === shape) return; shape = key;
      nodes = spec.animals.map((a) => { const n = el('button', { type: 'button', class: 'farm-card', role: 'radio', onclick: () => pick({ kind: a.id }) }, Farm.art.picture(130, (g) => { g.translate(0, -2); g.scale(1.05, 1.05); Farm.art.face(g, a.id, spec.team); }), el('b', {}, a.name), el('small', {}, a.line), el('span', { class: 'farm-bars', 'aria-hidden': true }, ['Speed', 'Kick', 'Weight'].map((w, i) => el('span', {}, el('i', {}, w), el('em', { style: `--n:${a.bars[i]}` }))))); return { id: a.id, n }; }); cards.replaceChildren(...nodes.map((x) => x.n));
      sides = [0, 1].map((t) => { const count = el('small'), n = el('button', { type: 'button', class: 'farm-team t' + t, onclick: () => pick({ team: t }) }, badge(t, 44), el('span', {}, el('b', {}, Farm.art.TEAMS[t].name), count)); return { n, count }; }); teams.replaceChildren(...(spec.sides ? sides.map((x) => x.n) : [el('div', { class: 'farm-team mine t' + spec.team }, badge(spec.team, 44), el('span', {}, el('b', {}, `You play for the ${Farm.art.TEAMS[spec.team].name}`), el('small', {}, Farm.art.TEAMS[spec.team].scarf)))]));
    };
    const paint = () => {
      title.textContent = spec.title || ''; text.textContent = spec.text || ''; text.hidden = !spec.text; build(); for (const { id, n } of nodes) { n.setAttribute('aria-checked', id === spec.kind); n.classList.toggle('on', id === spec.kind); }
      if (spec.sides) sides.forEach(({ n, count }, t) => { n.classList.toggle('on', spec.team === t); n.setAttribute('aria-pressed', spec.team === t); n.disabled = !!spec.full?.[t] && spec.team !== t; count.textContent = n.disabled ? 'Full' : `${spec.sides[t]} ${spec.sides[t] === 1 ? 'player' : 'players'}`; });
      ready.textContent = spec.ready ? 'Ready! Tap to change' : 'I’m ready'; ready.classList.toggle('done', !!spec.ready); root.firstChild.classList.toggle('waiting', !!spec.ready);
    };
    art.then(() => paint());
    return { update(next) { spec = next; paint(); }, release() {}, close() {} };
  });
})();
