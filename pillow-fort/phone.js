/* Shows your own child and your hearts above the joystick. The controls stay the shared ones. game.js adds { kid: { color, hearts, full, asleep, team } } to the pad. */
(() => {
  'use strict';
  const { el } = Cozy, here = document.currentScript.src.replace(/[^/]*$/, ''), plain = Phone.views.pad.plain || Phone.views.pad;
  const art = window.Fort?.art ? Promise.resolve() : new Promise((done) => { const n = el('script', { src: here + 'art.js' }); n.onload = done; n.onerror = done; document.head.append(n); });
  // wrapped, not replaced: without `kid` this is exactly the shared pad, so other games are not touched
  const pad = (root, api) => {
    const inner = plain(root, api), box = el('div', { class: 'fort-me' }), face = el('span'), team = el('span', { class: 'team' }), hearts = el('span', { class: 'hearts', role: 'img' }); let was = '', kid = null; face.style.display = 'contents';
    const paint = () => {
      if (!kid) { box.remove(); return; } if (!box.isConnected) { box.append(face, hearts, team); root.prepend(box); }
      hearts.setAttribute('aria-label', `${kid.hearts} of ${kid.full} hearts`); hearts.replaceChildren(...Array.from({ length: kid.full }, (_, i) => el('i', { class: i < kid.hearts ? '' : 'gone' }, '♥'))); team.hidden = kid.team == null; if (kid.team != null) { team.textContent = ['Moons', 'Stars'][kid.team]; team.className = 'team t' + kid.team; }
      const key = [kid.color, kid.asleep, kid.team].join(); if (key === was || !window.Fort?.art) return; was = key; const A = Fort.art, L = A.look(kid.color, 4); face.replaceChildren(A.picture(92, (g) => { g.translate(0, 41); g.scale(0.84, 0.84); A.kid(g, L, { face: 1.3, charge: -1, time: 0.4, mood: kid.asleep ? 'sleep' : 'happy', team: kid.team }, A.pillowSprites(3)); }));
    };
    art.then(paint); return { ...inner, update(spec, info) { kid = spec.kid || null; inner.update(spec, info); paint(); } };
  };
  pad.plain = plain; Phone.view('pad', pad);
})();
