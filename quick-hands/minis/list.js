/* All mini-games, one file each. To add one: put its file here in minis/ and its name in this list. The TV, the phones and the tests all load from it. */
(function (root) {
  'use strict';
  const LIST = ['clock', 'tea', 'rope', 'pancakes', 'birds', 'toast', 'opposite', 'apples', 'bell', 'tune', 'cups', 'magpie', 'count', 'flock', 'socks', 'snail', 'circle', 'run', 'wind', 'wipe', 'nothing', 'still', 'tiptoe', 'together', 'potato', 'tug', 'pies', 'chef', 'storm', 'maze'];
  if (typeof module !== 'undefined') { module.exports = LIST; return; }
  const here = document.currentScript.src, extra = document.currentScript.className;
  root.QH.ready = Promise.all(LIST.map((name) => new Promise((done, fail) => { const s = document.createElement('script'); s.src = new URL(name + '.js', here).href; s.className = extra; s.async = false; s.onload = done; s.onerror = () => fail(new Error('minis/' + name + '.js did not load')); document.head.append(s); })));
  root.QH.ready.catch(() => {});
})(typeof window === 'undefined' ? globalThis : window);
