/* 티코와 끝말잇기. 서버(Node)와 브라우저가 같이 쓴다. */
(function (root) {
'use strict';
const L = 588, T = 28, B = 0xac00;
/* 두음법칙: 력 → 역, 로 → 노, 녀 → 여 */
function heads(ch) {
  const n = ch.charCodeAt(0) - B; if (n < 0 || n > 11171) return [ch]; const l = n / L | 0, v = (n % L) / T | 0, y = [2, 3, 6, 7, 12, 17, 20].includes(v), to = l === 5 ? (y ? 11 : 2) : l === 2 && [6, 12, 17, 20].includes(v) ? 11 : -1;
  return to < 0 ? [ch] : [ch, String.fromCharCode(B + to * L + n % L)];
}
const last = w => w[w.length - 1], pick = a => a[Math.random() * a.length | 0];
class Words {
  constructor(d) { this.pool = [d.easy, d.mid, d.hard].map(s => s.split(' ')); this.all = new Set([d.easy, d.mid, d.hard, d.rest].join(' ').split(' ')); this.by = new Map(); this.all.forEach(w => { const k = w[0]; if (!this.by.has(k)) this.by.set(k, []); this.by.get(k).push(w); }); this.head = this.pool.map(p => { const m = new Map(); p.forEach(w => { if (!m.has(w[0])) m.set(w[0], []); m.get(w[0]).push(w); }); return m; }); }
  next(w) { return heads(last(w)).reduce((n, h) => n + (this.by.get(h) || []).length, 0); }          // 뒤에 올 수 있는 낱말 수
}
const LV = { 1: { name: '쉬움', forget: .09, safe: 25 }, 2: { name: '보통', forget: .02, safe: 6 }, 3: { name: '어려움', forget: 0, safe: 0 } };
const SAY = { mine: ['그럼 나는', '음, 나는', '좋아! 나는', '받아라!', '이건 어때?', '헤헤, 나는'], learned: ['배운 말이 생각났어!', '이거 내가 배운 말이야!'], win: ['으악, 생각이 안 나! 네가 이겼어!', '헉… 모르겠어. 내가 졌다!', '졌다! 너 정말 잘한다!'], lose: ['내가 이겼다! 그래도 재미있었어.', '헤헤, 내가 이겼어! 한 판 더 할래?'] };
class Chain {
  constructor(words, level, learned = []) {
    this.W = words; this.lv = LV[level] ? +level : 1; this.learned = new Set(learned.filter(w => /^[가-힣]{2,8}$/.test(w))); this.used = new Set(); this.log = []; this.score = 0; this.hints = 3; this.over = null; this.unknown = null; this.mood = 'happy';
    const first = pick(words.pool[0].filter(w => words.next(w) > 60)); this.put(first, false); this.msg = `내가 먼저 할게! ${first}!`;
  }
  need() { return heads(last(this.log[this.log.length - 1].w)); }
  put(w, me, vouch) { this.used.add(w); this.log.push({ w, me, ...(vouch ? { vouch: 1 } : {}) }); }
  cands(pools) { const out = []; for (const h of this.need()) { for (const p of pools) for (const w of this.W.head[p].get(h) || []) if (!this.used.has(w)) out.push(w); for (const w of this.learned) if (w[0] === h && !this.used.has(w)) out.push(w); } return out; }
  end(who) { this.over = who; this.unknown = null; this.mood = who === 'win' ? 'huh' : 'happy'; this.msg = pick(SAY[who]); if (who === 'lose') { const w = this.cands([0, 1])[0] || this.cands([2])[0]; if (w) this.msg += ` "${w}" 같은 말이 있었지!`; } }
  turn() {                                            // 티코 차례
    const c = this.lv, o = LV[c]; if (this.log.length > 6 && Math.random() < o.forget) return this.end('win');
    let a = this.cands(c === 1 ? [0] : c === 2 ? [0, 1] : [0, 1, 2]); if (c < 3) { const s = a.filter(w => this.W.next(w) >= o.safe); if (s.length) a = s; else if (c === 1) a = a.filter(w => this.W.next(w) > 0); } else if (this.log.length < 8) { const s = a.filter(w => this.W.next(w) >= 8); if (s.length) a = s; }
    if (!a.length && c === 1 && Math.random() < .75) a = this.cands([1]).filter(w => this.W.next(w) >= o.safe);
    if (!a.length && this.log.length < 10) a = this.cands([0, 1, 2]);
    if (!a.length) return this.end('win');
    const known = a.filter(w => this.learned.has(w)); let w; if (known.length && Math.random() < .4) w = pick(known); else if (c === 3) w = a.map(x => [x, this.W.next(x) * (.6 + Math.random())]).sort((x, y) => x[1] - y[1])[0][0]; else w = pick(a);
    this.put(w, false); this.mood = 'happy'; this.msg = `${pick(this.learned.has(w) ? SAY.learned : SAY.mine)} ${w}!`;
    if (this.W.next(w) === 0 && c === 3) this.msg += ' 이을 수 있겠어?';
  }
  no(msg) { this.mood = 'huh'; this.msg = msg; return this; }
  play(raw, vouch) {
    if (this.over) return this; const w = String(raw).normalize('NFC').replace(/[\s.,!?~]/g, ''), n = this.need(); this.unknown = null;
    if (!w) return this; if (!/^[가-힣]+$/.test(w)) return this.no('한글로 된 낱말만 할 수 있어!'); if (w.length < 2) return this.no('두 글자보다 긴 낱말로 해 줘!'); if (w.length > 8) return this.no('너무 길어! 여덟 글자까지만 돼.');
    if (!n.includes(w[0])) return this.no(`${n.map(x => `"${x}"`).join('나 ')}로 시작해야 해!`.replace(/"([가-힣])"로 시작/, (_, c) => `"${c}"${(c.charCodeAt(0) - B) % T && (c.charCodeAt(0) - B) % T !== 8 ? '으' : ''}로 시작`)); if (this.used.has(w)) return this.no(`"${w}"${(last(w).charCodeAt(0) - B) % T ? '은' : '는'} 벌써 나왔어!`);
    const real = this.W.all.has(w) || this.learned.has(w); if (!real && !vouch) { this.unknown = w; return this.no(`"${w}"? 처음 듣는 말이야. 진짜 있는 낱말이야?`); }
    this.put(w, true, !real); if (real) this.score++; this.turn(); return this;
  }
  hint() {
    if (this.over || !this.hints) return this; const a = [...this.cands([0]), ...this.cands([1])], b = a.length ? a : this.need().flatMap(h => this.W.by.get(h) || []).filter(w => !this.used.has(w)); if (!b.length) return this.no('나도 생각이 안 나… 이건 이을 말이 없는 것 같아!');
    this.hints--; const w = a.length ? pick(a.slice(0, 12)) : pick(b); this.mood = 'happy'; this.msg = `힌트! ${w[0]}${[...w.slice(1)].map((c, i) => i === w.length - 2 && w.length > 2 ? c : '○').join('')} (${w.length}글자)`; return this;
  }
  quit() { if (!this.over) this.end('lose'); return this; }
  view() { return { lv: this.lv, name: LV[this.lv].name, log: this.log, need: this.over ? [] : this.need(), score: this.score, hints: this.hints, msg: this.msg, mood: this.mood, over: this.over, unknown: this.unknown }; }
}
/* 화면이나 서버가 받은 요청 하나를 처리 → 새 판 또는 이어지는 판 */
function act(game, m, words, learned) { if (m.a === 'start') return new Chain(words, m.lv, learned()); if (!game) return null; if (m.a === 'word') game.play(m.w); else if (m.a === 'vouch' && game.unknown) game.play(game.unknown, true); else if (m.a === 'hint') game.hint(); else if (m.a === 'quit') game.quit(); return game; }
/* 티코가 배운 낱말 중 끝말잇기에 쓸 만한 것 */
const learnedOf = T => [...new Set(T.items.flatMap(i => i.f ? [i.f.s, ...(i.f.cop && !i.f.neg ? i.f.vals.slice(-1) : [])] : []))].filter(w => /^[가-힣]{2,8}$/.test(w));
const out = { Words, Chain, act, heads, learnedOf }; if (typeof module === 'object') module.exports = out; else root.TicoChain = out;
})(globalThis);
