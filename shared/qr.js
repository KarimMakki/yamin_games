/* Cozy.qr(text): a QR code as an SVG string, made here so no other website is needed. Byte mode, error correction M, up to 213 bytes. */
(function () {
  'use strict';
  // for version 1..10 at level M: error correction bytes per block, number of blocks, all bytes
  const EC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5], ALL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  const divisor = (n) => { const r = Array(n).fill(0); r[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; };
  const remainder = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };

  /** Rows of booleans, true is dark. */
  const matrix = (text) => {
    const bytes = [...new TextEncoder().encode(text)];
    let v = 1; const room = () => ALL[v - 1] - EC[v - 1] * BLOCKS[v - 1];
    while (bytes.length + (v > 9 ? 3 : 2) > room()) if (++v > 10) throw new Error('Too long for a QR code');
    // data bits
    const bits = [], put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, v > 9 ? 16 : 8); bytes.forEach((b) => put(b, 8));
    put(0, Math.min(4, room() * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for (let pad = 0xec; data.length < room(); pad ^= 0xec ^ 0x11) data.push(pad);
    // error correction, interleaved
    const nb = BLOCKS[v - 1], ec = EC[v - 1], short = nb - (ALL[v - 1] % nb), len = Math.floor(ALL[v - 1] / nb), div = divisor(ec), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + len - ec + (i < short ? 0 : 1)); k += d.length; blocks.push({ d, e: remainder(d, div) }); }
    const out = [];
    for (let i = 0; i <= len - ec; i++) blocks.forEach((b) => { if (i < b.d.length) out.push(b.d[i]); });
    for (let i = 0; i < ec; i++) blocks.forEach((b) => out.push(b.e[i]));
    // fixed patterns
    const size = v * 4 + 17, m = Array.from({ length: size }, () => Array(size).fill(false)), fixed = m.map((r) => r.slice());
    const set = (x, y, on) => { m[y][x] = on; fixed[y][x] = true; };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
    }
    const align = v === 1 ? [] : v < 7 ? [6, size - 7] : [6, (size - 1) / 2, size - 7];
    align.forEach((x, i) => align.forEach((y, j) => {
      const last = align.length - 1; if ((!i && !j) || (!i && j === last) || (i === last && !j)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    const format = (mask) => {
      let r = mask; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); // level M is 00
      const b = ((mask << 10) | r) ^ 0x5412, bit = (i) => ((b >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, true);
    };
    format(0);
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const on = ((b >>> i) & 1) === 1, x = size - 11 + (i % 3), y = Math.floor(i / 3); set(x, y, on); set(y, x, on); }
    }
    // data, in a zigzag from the right
    let k = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let n = 0; n < size; n++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - n : n;
        if (!fixed[y][x] && k < out.length * 8) { m[y][x] = ((out[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k++; }
      }
    }
    // the mask that is easiest to read
    const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
    const flip = (f) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && f(x, y) === 0) m[y][x] = !m[y][x]; };
    const lines = () => [...m, ...m.map((_, x) => m.map((r) => r[x]))].map((r) => r.map((b) => (b ? 1 : 0)).join(''));
    const penalty = () => {
      let p = 0, dark = 0;
      for (const l of lines()) { for (const run of l.match(/0+|1+/g)) if (run.length >= 5) p += run.length - 2; for (let i = 0; i + 11 <= l.length; i++) { const s = l.slice(i, i + 11); if (s === '10111010000' || s === '00001011101') p += 40; } }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { dark += m[y][x]; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3; }
      return p + Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10;
    };
    let best = 0, low = Infinity;
    MASKS.forEach((f, i) => { flip(f); format(i); const p = penalty(); if (p < low) { low = p; best = i; } flip(f); });
    flip(MASKS[best]); format(best);
    return m;
  };

  const qr = (text) => {
    const m = matrix(text), n = m.length + 8; // a quiet edge of 4
    const d = m.map((r, y) => r.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
    return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="QR code"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#1d120c" d="${d}"/></svg>`;
  };
  if (typeof module !== 'undefined') module.exports = { qr, matrix }; else (window.Cozy = window.Cozy || {}).qr = qr;
})();
