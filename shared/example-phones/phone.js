/* An example of a game's own phone screen: a drawing pad. The big screen gets the lines while they are drawn, as "data".
   Used because game.js says custom: true and asks with { view: 'draw' }. */
Phone.view('draw', (root, api) => {
  const { el } = Cozy, title = el('h1'), canvas = el('canvas'), g = canvas.getContext('2d'), lines = []; let line = null, fresh = [], timer = 0, sent = false;
  const button = (label, primary, onclick) => el('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), onclick }, label);
  const clear = button('Start over', false, () => { lines.length = 0; fresh = []; api.data({ clear: true }); paint(); }), done = button('Done', true, () => { if (sent || !lines.length) return; flush(); sent = api.answer('done'); });
  root.append(el('div', { class: 'draw' }, title, canvas, el('div', { class: 'draw-row' }, clear, done)));
  const paint = () => {
    const s = canvas.clientWidth * devicePixelRatio; if (!s) return; if (canvas.width !== Math.round(s)) canvas.width = canvas.height = Math.round(s);
    g.fillStyle = '#fff8ea'; g.fillRect(0, 0, canvas.width, canvas.width); g.lineWidth = canvas.width * 0.022; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = api.me.hex;
    for (const l of lines) { g.beginPath(); g.moveTo((l[0] / 1000) * canvas.width, (l[1] / 1000) * canvas.width); for (let i = 0; i < l.length; i += 2) g.lineTo((l[i] / 1000) * canvas.width, (l[i + 1] / 1000) * canvas.width); g.stroke(); }
    done.disabled = !lines.length;
  };
  const flush = () => { clearTimeout(timer); timer = 0; if (fresh.length) api.data({ points: fresh }); fresh = []; };
  const at = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top].map((v) => Math.round(Math.max(0, Math.min(1, v / b.width)) * 1000)); };
  const add = (p, start) => { if (start) { line = [...p]; lines.push(line); } else line.push(...p); fresh.push(start ? 1 : 0, ...p); timer = timer || setTimeout(flush, 60); paint(); };
  canvas.addEventListener('pointerdown', (e) => { if (line || sent) return; e.preventDefault(); canvas.setPointerCapture(e.pointerId); canvas.finger = e.pointerId; add(at(e), true); });
  canvas.addEventListener('pointermove', (e) => { if (line && canvas.finger === e.pointerId) add(at(e), false); });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => { if (canvas.finger === e.pointerId) line = null; });
  const seen = new ResizeObserver(paint); seen.observe(canvas);
  return { update(spec, { fresh: f }) { title.textContent = spec.title || ''; if (f) sent = false; paint(); }, release() { line = null; flush(); }, close() { seen.disconnect(); clearTimeout(timer); } };
});
