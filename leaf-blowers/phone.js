/* Shows your own person above the joystick, so you know whom to look for. The controls stay the shared ones. game.js adds { me: { color, strong, team } } to the pad. */
(() => {
  'use strict';
  const { el } = Cozy, here = document.currentScript.src.replace(/[^/]*$/, ''), plain = Phone.views.pad.plain || Phone.views.pad;
  const art = window.Blow?.art ? Promise.resolve() : new Promise((done) => { const n = el('script', { src: here + 'art.js' }); n.onload = n.onerror = done; document.head.append(n); });
  // wrapped, not replaced: without `me` this is exactly the shared pad, so other games are not touched
  const pad = (root, api) => {
    const inner = plain(root, api), box = el('div', { class: 'leaf-me' }), face = el('span'), team = el('b'); let was = '', me = null; box.append(face, team);
    const paint = () => { if (!me) { box.remove(); return; } if (!box.isConnected) root.prepend(box); const id = [me.color, me.strong, me.team].join(); if (id === was || !window.Blow?.art) return; was = id; face.replaceChildren(Blow.art.portrait(me.color, 92, { strong: me.strong })); const t = Blow.art.TEAMS[me.team]; team.hidden = !t; if (t) { team.textContent = t.name; team.style.cssText = `background:${t.hex};color:${t.ink}`; } };
    art.then(paint); return { ...inner, update(spec, info) { me = spec.me || null; inner.update(spec, info); paint(); } };
  };
  pad.plain = plain; Phone.view('pad', pad);
})();
