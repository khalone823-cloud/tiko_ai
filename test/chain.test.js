'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { Words, Chain, heads } = require('../server/chain'), W = new Words(require('../server/words.json'));
test('두음법칙', () => { assert.deepEqual(heads('력'), ['력', '역']); assert.deepEqual(heads('로'), ['로', '노']); assert.deepEqual(heads('녀'), ['녀', '여']); assert.deepEqual(heads('가'), ['가']); });
test('끝말잇기 규칙을 지킨다', () => {
  for (const lv of [1, 2, 3]) for (let i = 0; i < 60; i++) {
    const g = new Chain(W, lv, ['펭귄']); while (!g.over && g.log.length < 120) { const c = g.need().flatMap(h => W.by.get(h) || []).filter(w => !g.used.has(w)); if (!c.length) { g.quit(); break; } g.play(c[Math.random() * c.length | 0]); }
    assert.ok(g.over || g.log.length >= 120); g.log.forEach((x, k) => { if (k) assert.ok(heads(g.log[k - 1].w.slice(-1)).includes(x.w[0]), `${g.log[k - 1].w} → ${x.w}`); }); assert.equal(new Set(g.log.map(x => x.w)).size, g.log.length);
  }
});
test('없는 낱말은 되묻고, 우기면 받아 주지만 점수는 안 준다', () => { const g = new Chain(W, 1), w = g.need()[0] + '뷁뷁'; g.play(w); assert.equal(g.unknown, w); assert.equal(g.log.length, 1); g.play(w, true); assert.ok(g.log.some(x => x.w === w)); assert.equal(g.score, 0); const n = g.log.length; g.play('가'); assert.equal(g.log.length, n); });
