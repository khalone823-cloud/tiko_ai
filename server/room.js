'use strict';
/* 서버 전체에 티코는 하나. 학습도 대답도 서버가 해서 모두가 같은 티코를 본다. */
const { randomBytes } = require('crypto');
const { plan, wish, subjects, asFact, FALL, NOW, SOS, SOSTEXT } = require('./voice');
const { think, parts, common, addJosa, lone } = require('./mind');
const { Talk, unslang } = require('./talk'), TALKER = new Talk(require('./talk.json'), require('./pairs.json'));
const { isText, pack, command, docAsk, report, hints, LONG } = require('./read');
const F = require('./find'), { search, NAME: WEB } = require('./search');
const { Words, act: chainAct, learnedOf } = require('./chain'); let WORDS = null;
const { Tico, SEEDS, clean, bare, parse, isQuestion, speak, tail } = require('./brain');

const MAX = 3000, SEED = new Set(SEEDS.map(s => s.id));
const PET = ['헤헤, 간지러워!', '쓰담쓰담 좋아!', '으응, 기분 좋다.', '더 쓰다듬어 줘!', '머리가 따뜻해졌어.', '헤헤, 힘이 나!', '귀 뒤도 부탁해!', '졸음이 솔솔 와.'], PRAISE = ['헤헤, 더 열심히 배울게!', '정말? 고마워!', '네가 잘 가르쳐 준 덕분이야.', '칭찬 들으니까 힘이 나!', '부끄럽지만 좋아!'];
const CH = ['teach', 'ask', 'talk'];
const uid = () => Date.now().toString(36) + randomBytes(4).toString('hex');
const FIELDS = { fact: ['text'], qa: ['q', 'a'], alias: ['a', 'b'], pair: ['q', 'ref'], hide: ['ref'], doc: [] };
function tidy(r) {                                    // 믿을 수 없는 입력 → 깨끗한 기록 (아니면 null)
  if (!r || typeof r !== 'object' || !Object.hasOwn(FIELDS, r.k) || !/^[\w-]{1,40}$/.test(r.id)) return null;
  const o = { id: String(r.id), k: r.k, t: Number.isFinite(r.t) ? r.t : Date.now(), by: /^[a-f0-9]{12}$/.test(r.by) ? r.by : '', n: cleanName(r.n) };
  if (r.k === 'doc') { if (!/^[\w-]{1,40}$/.test(r.g) || !Number.isInteger(r.i) || r.i < 0 || r.i > 20 || typeof r.text !== 'string' || !r.text.trim() || r.text.length > 12100) return null; return { ...o, g: r.g, i: r.i, title: clean(String(r.title || '')).slice(0, 40), text: r.text }; }
  for (const f of FIELDS[r.k]) { if (typeof r[f] !== 'string') return null; o[f] = clean(r[f]).slice(0, f === 'a' ? 500 : 300); if (!o[f]) return null; }
  return o;
}
const loveOf = l => Array.isArray(l) && l.length === 2 && l.every(n => Number.isInteger(n) && n >= 0 && n <= 1e5) ? l.slice() : null;
const cleanName = n => typeof n === 'string' ? n.normalize('NFC').replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 10) : '';

/* 여럿이 쓰니까 "내 이름"은 말한 사람의 이름으로, "너"는 티코로 바꿔 기억한다 */
function personal(text, name) {
  const J = (n, a, b) => n + (tail(n) ? a : b), ws = clean(text).split(' ');
  const put = (w, i) => {
    const m = w.match(/^(.*?)([?？!.,~]*)$/), c = m[1];
    const say = v => v + m[2];
    const map = n => ({ 'ㄴ': J(n, '은', '는'), '의': n + '의', '가': J(n, '이', '가'), '를': J(n, '을', '를') });
    const me = map(name), you = map('티코');
    if (i === 0) { if (/^(나는|난|저는|전)$/.test(c)) return say(me['ㄴ']); if (c === '제') return say(me['의']); if (c === '네' && ws[1] && !/^(개|명|번|시|살|마리|가지|달|권|장)/.test(ws[1])) return say(you['의']); }
    if (/^(내|나의|저의)$/.test(c)) return say(me['의']); if (/^(내가|제가)$/.test(c)) return say(me['가']); if (/^(나를|저를)$/.test(c)) return say(me['를']);
    if (/^(너는|넌)$/.test(c)) return say(you['ㄴ']); if (/^너의$/.test(c)) return say(you['의']); if (/^(네가|니가)$/.test(c)) return say(you['가']); if (/^너를$/.test(c)) return say(you['를']);
    return w;
  };
  return ws.map(put).join(' ');
}

const TALK = [
  [/^(오늘 |요즘 |지금까지 )?(뭘|뭐|무엇을) (알아|배웠)|(아는|배운) (거|것|게) (다|뭐|전부)/, r => { const s = [...new Set(r.T.items.map(i => i.f ? speak(i.f.s) : i.text))]; return s.length ? `${s.slice(-12).join(', ')}${s.length > 12 ? ' 같은 것들' : ''}에 대해 배웠어. 지식장에서 다 볼 수 있어.` : '아직 아무것도 못 배웠어.'; }],
  [/^(안녕|하이|ㅎㅇ|반가워)/, (r, u) => `안녕, ${u.name}! 난 티코야. 지금 ${r.T.items.length}개 알고 있어.`],
  [/^(고마워|땡큐|ㄱㅅ)/, () => '나야말로 고마워!'],
  [/^(잘했어|똑똑|대단|최고)/, () => '헤헤, 다들 잘 가르쳐 준 덕분이야.'],
  [/^(너는|넌|너)?\s?(누구|이름|뭐야)|^(네|너의|니) 이름/, () => '난 티코! 모두가 가르쳐 주는 것만 아는 작은 AI야.'],
];

class Room {
  constructor(code, d, store, voice = null) {
    this.voice = voice; this.find = search; this.line = Promise.resolve(); this.wait = 0;
    this.code = code; this.recs = d.recs.map(tidy).filter(Boolean).slice(-MAX * 2);
    this.asks = (d.asks || []).slice(-30); this.ch = 'ask'; this.log = (d.log || []).slice(-240).map(({ friend, ...m }) => ({ ...m, ch: CH.includes(m.ch) ? m.ch : friend ? 'talk' : 'ask', acts: undefined })); this.gone = (d.gone || []).slice(-1000); this.love = loveOf(d.love) || [0, 0]; this.rank = (Array.isArray(d.rank) ? d.rank : []).slice(0, 200);
    this.store = store; this.users = new Set(); this.pend = new Map(); this.acts = new Map(); this.T = new Tico(); this.todo = 0; this.busy = false; this.dirty = false;
    this.reload(); this.study();
  }
  data() { return { recs: this.recs, asks: this.asks, log: this.log.map(({ acts, ...m }) => m), gone: this.gone, love: this.love, rank: this.rank, at: Date.now() }; }
  reload() { this.T.load([...SEEDS, ...this.recs]); }

  /* ---- 알리기·저장 ---- */
  cast(m, except) { const s = JSON.stringify(m); for (const u of this.users) if (u !== except) u.raw(s); }
  touch() { this.dirty = true; clearTimeout(this.st); this.st = setTimeout(() => this.flush(), 1500); }
  async flush() {
    clearTimeout(this.st); if (this.saving) await this.saving; if (!this.dirty) return; this.dirty = false;
    this.saving = this.store.save(this.code, this.data()).catch(e => { console.error('저장 실패', this.code, e.message); this.dirty = true; this.st = setTimeout(() => this.flush(), 15000); }).finally(() => { this.saving = null; });
    return this.saving;
  }
  people() {
    const boss = new Set([...this.users].filter(u => u.admin).map(u => u.id));
    const c = new Map(); for (const r of this.recs) if (r.by && r.k !== 'hide' && r.k !== 'pair' && !(r.k === 'doc' && r.i)) { const p = c.get(r.by) || { id: r.by, name: r.n, count: 0, on: false }; p.count++; p.name = r.n || p.name; c.set(r.by, p); }
    for (const u of this.users) { const p = c.get(u.id) || { id: u.id, count: 0 }; p.name = u.name; p.on = true; c.set(u.id, p); }
    return [...c.values()].sort((a, b) => b.on - a.on || b.count - a.count).slice(0, 60).map(p => ({ ...p, admin: boss.has(p.id) }));
  }
  brain() { return { t: 'brain', n: this.T.items.length, think: this.busy, score: this.T.score, map: this.busy && this.lastMap ? this.lastMap : (this.lastMap = this.T.map().slice(-Math.min(200, Math.max(90, this.T.items.filter(i => !i.rec.seed).length + 30))).map(p => [p.id, +p.x.toFixed(3), +p.y.toFixed(3)])) }; }
  join(u) {
    for (const o of this.users) if (o.id === u.id) o.kick('다른 창에서 티코를 열어서 이 창은 멈췄어.');
    this.users.add(u); u.room = this;
    u.send({ t: 'welcome', you: u.id, admin: u.admin, gone: this.gone, love: this.love, rank: this.rank.slice(0, 10), seeds: SEEDS, recs: this.recs, asks: this.asks, log: this.log.map(m => this.view(m, u)), durable: this.store.durable });
    u.send(this.brain()); this.cast({ t: 'people', people: this.people() });
  }
  leave(u) { if (!this.users.delete(u)) return; this.pend.delete(u.id); u.room = null; this.cast({ t: 'people', people: this.people() }); }

  /* ---- 학습 (서버가 멈추지 않게 조금씩) ---- */
  study(ids) { const F = ids && this.fit ? this.T.items.filter(i => ids.includes(i.id)) : null; this.T.focus = F?.length ? F : null; this.todo = Math.max(this.todo, this.fit ? 70 : 500); this.fit = true; if (!this.busy) { this.busy = true; this.cast({ t: 'brain', think: true }); setTimeout(() => this.tick(), 30); } }
  tick() {
    if (this.T.items.length >= 2) { const t0 = performance.now(); while (this.todo > 0 && performance.now() - t0 < 10) { this.T.train(2); this.todo -= 2; } if (this.todo > 0) return void setTimeout(() => this.tick(), 6); this.T.exam(); }
    else { this.todo = 0; this.T.score = null; }
    this.busy = false; this.lastMap = null; this.cast(this.brain());
  }

  /* ---- 기록 바꾸기 ---- */
  save(ops) {
    const set = [], del = []; for (const o of ops) { const id = o.del || o.set.id; this.recs = this.recs.filter(r => r.id !== id); if (o.set) { this.recs.push(o.set); set.push(o.set); this.gone = this.gone.filter(x => x !== id); } else { del.push(id); this.gone = [...this.gone.filter(x => x !== id), id].slice(-1000); } }
    this.reload(); this.cast({ t: 'recs', set, del }); this.cast({ t: 'people', people: this.people() }); this.study(set.map(s => s.id)); this.touch();
  }
  mk(u, r) { return tidy({ ...r, id: uid(), t: Date.now(), by: u.id, n: u.name }); }
  own(u, r) { return u.admin || !!r && r.by === u.id; }
  full(u, n = 1) { if (this.recs.length + n <= MAX) return false; u.send({ t: 'note', text: `티코 머리가 꽉 찼어. ${MAX}개까지만 외울 수 있어.` }); return true; }
  doneAsk(q) { const k = bare(q), n = this.asks.filter(a => a.q !== k); if (n.length !== this.asks.length) { this.asks = n; this.cast({ t: 'asks', asks: n }); } }
  addAsk(u, q) { const k = bare(q).slice(0, 200); if (this.asks.some(a => a.q === k)) return; this.asks = [...this.asks, { q: k, n: u.name }].slice(-30); this.cast({ t: 'asks', asks: this.asks }); }

  /* ---- 말하기: acts = [[글자, 누를 수 있는 사람(없으면 모두), 함수]] ---- */
  view(m, u) { return { ...m, acts: (m.acts || []).map((a, i) => a.may && !u.admin && !a.may.includes(u.id) ? null : { i, l: a.l }).filter(Boolean) }; }
  say(text, o = {}) {
    const m = { id: uid(), who: o.u ? o.u.id : 'tico', n: o.u ? o.u.name : '티코', text, steps: o.steps, src: o.src, tag: [...new Set([o.tag, this.heard?.tag].filter(Boolean))].join(' · ') || undefined, ch: o.ch || this.ch, t: Date.now() };
    if (o.acts?.length) { m.acts = o.acts.map(([l, may, f]) => ({ l, may, f })); this.acts.set(m.id, m); if (this.acts.size > 80) { const old = this.acts.keys().next().value; this.acts.get(old).acts = undefined; this.acts.delete(old); this.cast({ t: 'acted', id: old }); } }
    this.log.push(m); const same = this.log.filter(x => x.ch === m.ch); if (same.length > 80) this.log.splice(this.log.indexOf(same[0]), 1);
    for (const u of this.users) u.send({ t: 'say', m: this.view(m, u) }); this.touch();
  }
  act(u, id, i) { const m = this.acts.get(id), a = m?.acts?.[i]; if (!a || a.may && !u.admin && !a.may.includes(u.id)) return; m.acts = undefined; this.acts.delete(id); this.cast({ t: 'acted', id }); this.ch = m.ch; a.f(u); }
  /* 티코의 말: p가 있으면 생성 모델이 문장을 짓고, 없거나 못 지으면 text를 말한다. 순서를 지키려고 한 줄로 세운다. */
  tell(p, text, o = {}, avoid) {
    if (/[가-힣]$/.test(text)) text += '.';
    const ch = o.ch || this.ch; o = { ...o, ch, tag: [o.tag, this.heard?.tag].filter(Boolean).join(' · ') || undefined };
    if (!this.voice || !p && !this.wait) return this.say(text, o);
    const long = this.wait > 6; this.wait++; if (p && !long) this.cast({ t: 'typing', ch });
    this.line = this.line.then(async () => {
      let y = text; if (p && !long) try { y = await this.voice.write(p.mode, p.x, text, { avoid }); } catch (e) { console.error('말하기 오류', e); }
      const acts = [...(p && o.again !== false ? [['다르게 말해 줘', null, () => this.tell(p, text, o, y)]] : []), ...(o.acts || [])]; this.say(y, { ...o, acts });
    }).catch(e => console.error('말하기 오류', e)).finally(() => { this.wait--; });
  }
  mood(mood, ids = []) { this.cast({ t: 'mood', mood, ids }); }
  setPend(u, q) { if (q) this.pend.set(u.id, q); else this.pend.delete(u.id); u.send({ t: 'pend', q: q || null }); }

  /* ---- 가르치기 ---- */
  learn(u, r, near) {
    if (r.k === 'alias' && this.T.last(r.a) === this.T.last(r.b)) return this.say('같은 낱말이잖아!');
    if (r.k !== 'alias' && this.T.same(r)) { this.mood('happy'); if (near) this.doneAsk(near); return this.say('응, 그건 이미 알고 있어!'); }
    if (this.full(u, near ? 2 : 1)) return;
    const rec = this.mk(u, r); if (!rec) return; const c = this.T.conflict(r);
    const extra = near && r.k === 'fact' ? [{ set: this.mk(u, { k: 'pair', q: bare(near), ref: rec.id }) }] : [];
    const said = r.k === 'qa' ? `"${rec.q}"${tail(rec.q) ? '이' : ''}라고 물으면 "${rec.a}"${tail(rec.a) ? '이' : ''}라고 할게.` : r.k === 'alias' ? `${rec.a}랑 ${rec.b}${tail(rec.b) ? '은' : '는'} 같은 말이구나. 외웠어!` : `외웠어! ${speak(rec.text)}.`;
    const s0 = r.k === 'fact' && parse(rec.text)?.s, tl = s0 && !s0.includes(' ') ? this.T.like(s0) : null, typo = tl && tl[1] >= .84 ? tl[0] : null;
    const done = (ops, t) => {
      const back = ops.map(o => { const id = o.del || o.set.id, b = this.recs.find(x => x.id === id); return b ? { set: b } : { del: id }; });
      this.save(ops); if (r.k === 'qa') this.doneAsk(r.q); if (near) this.doneAsk(near);
      let link = ''; const f = r.k === 'fact' && parse(rec.text); if (f && f.cop && !f.neg) { const n = this.T.chain(f.s).filter(x => x.path.length > 1).pop(); if (n) link = `\n그럼 ${f.s}도 ${n.path[n.path.length - 1].f.vals.slice(-1)[0]}인 거네.`; }
      this.mood('happy', [rec.id]);
      const inf = r.k === 'fact' && f && f.cop && !f.neg ? this.T.chain(f.s).find(x => x.path.length === 2 && x.path[0].id === rec.id) : null, x = inf && inf.path[1].f.vals.slice(-1)[0];
      this.tell(r.k === 'fact' ? { mode: 'L', x: rec.text + (x ? `|${f.s}${tail(f.s) ? '은' : '는'} ${x}${tail(x) ? '이야' : '야'}` : '') } : null, t + link, { again: false, acts: [...(typo ? [[`"${typo}"${tail(typo) && tail(typo) !== 8 ? '으로' : '로'} 고쳐 외우기`, [u.id], p => { this.save(back); this.learn(p, { k: 'fact', text: `${typo}${tail(typo) ? '은' : '는'} ${f.p}` }); }]] : []), ['방금 거 취소', [u.id], () => { this.save(back); this.tell(null, '취소했어. 없던 걸로 할게.'); }]] });
    };
    if (!c) return done([{ set: rec }, ...extra], said);
    this.mood('huh', [c.id]); const old = c.rec, seed = SEED.has(old.id), who = !seed && old.by !== u.id && old.n ? `${old.n}${tail(old.n) ? '이' : '가'} ` : '';
    const alive = f => p => { if (!seed && !this.recs.includes(old)) return this.say('어라, 그 사이에 예전 지식이 없어졌어. 다시 가르쳐 줘.'); f(p); };
    this.say(`어? 전에는 ${who}"${c.k === 'qa' ? c.a : speak(c.text)}"라고 가르쳐 줬는데, 어느 쪽이 맞아?`, { acts: [
      ['새로 배운 게 맞아', seed ? [u.id] : [old.by], alive(() => done([seed ? { set: this.mk(u, { k: 'hide', ref: old.id }) } : { del: old.id }, { set: rec }, ...extra], '알겠어, 고쳐서 외웠어! ' + said))],
      ['예전 게 맞아', [u.id, old.by], () => this.say('응, 그대로 둘게.')],
      ['둘 다 맞아', [u.id, old.by], alive(() => done([{ set: rec }, ...extra], said))]] });
  }
  drop(u, items) {                                    // 자기가 가르친 것만, 관리자는 모두
    const gs = new Set(items.filter(r => r.k === 'doc').map(r => r.g)); items = [...new Set([...items, ...this.recs.filter(r => r.k === 'doc' && gs.has(r.g))])];
    const ok = items.filter(r => this.own(u, r)), ids = new Set(ok.map(r => r.id)); if (!ok.length) return 0;
    const ops = [], back = [];
    for (const r of ok) if (SEED.has(r.id)) { const h = this.mk(u, { k: 'hide', ref: r.id }); ops.push({ set: h }); back.push({ del: h.id }); } else { ops.push({ del: r.id }); back.push({ set: r }); }
    for (const r of this.recs) if (r.k === 'pair' && ids.has(r.ref)) { ops.push({ del: r.id }); back.push({ set: r }); }
    this.save(ops); u.back = back; u.send({ t: 'note', text: gs.size === 1 && ok.every(r => r.k === 'doc') ? `"${ok[0].title}" 글을 잊었어.` : `${ok.filter(r => !(r.k === 'doc' && r.i)).length}개를 잊었어.`, undo: true }); return ok.length;
  }
  undo(u) { if (!u.back) return; const b = u.back; u.back = null; if (!this.full(u, b.filter(o => o.set).length)) this.save(b); }

  env(u, like = 0) { const total = this.T.items.length, taught = this.T.items.filter(i => !i.rec.seed).length; return { name: u.name, web: WEB, like, total, taught, tz: 'Asia/Seoul', now: new Date(), personal: t => personal(t, u.name), who: r => r.seed ? '' : r.n || '친구' }; }
  /* 바로 앞 이야기 기억: 다음 말의 '그건', '왜?'를 알아듣기 위해 */
  recall(u, q, r) { const D = this.T.items.find(i => i.doc && i.id === r?.used?.[0]), f = parse(q), it = this.T.items.find(i => i.id === r?.used?.[0]); u.ctx = { s: f?.s && !/^(뭐|누구|어디)/.test(f.s) ? f.s : it?.f?.s || u.ctx?.s, q, f, used: r?.used || [], list: !!r?.list, doc: D?.doc, at: D ? +D.id.split('.')[1] : undefined }; }
  answer(u, q, r0) {
    const h = this.heard;
    const r = r0 || this.T.ask(q), has = i => this.T.items.some(x => x.id === i);
    this.recall(u, q, r);
    if (r.type === 'answer') { this.mood('happy', r.used); return this.tell(plan(q, r, this.T), r.text, { steps: r.steps, tag: r.soft ? '조금 자신 없어' : undefined, acts: [['잘했어!', null, p => { if (h?.sure) this.same(p, h.sure); this.good(p, q, r); }], ...(h?.sure ? [[`"${h.sure[0][0]}"${tail(h.sure[0][0]) ? '은' : '는'} 다른 말이야`, null, () => this.answer(u, h.raw)]] : []), ['틀렸어', null, p => { this.ch = 'teach'; this.setPend(p, q); this.mood('huh'); this.say(`앗, ${p.name}! 그럼 "${bare(q)}"에 뭐라고 대답하면 돼?`); }]] }); }
    const miss = () => { this.mood('huh', r.used); this.addAsk(u, q);
    this.tell(plan(q, r, this.T), r.text, { again: false, acts: [...(h?.maybe || []).map(([a, b]) => [`혹시 "${b}"?`, null, p => { this.same(p, [[a, b]]); this.question(p, h.raw.replace(a, b)); }]), ...(r.guess || []).map(g => [g.text, null, p => { if (!has(g.id) || this.full(p)) return; this.save([{ set: this.mk(p, { k: 'pair', q: bare(q), ref: g.id }) }]); this.doneAsk(q); this.mood('happy', [g.id]); this.say('아하! 그렇게 물어도 이 얘기구나. 배웠어.'); }]), ...this.lookUp(u, q), this.teachMe(q)] }); }, w = F.auto(q); u.last = q; return w ? this.look(u, w, miss) : miss();
  }
  /* 답을 칭찬하면 긴가민가했던 말투를 확실히 익힌다 */
  good(u, q, r) {
    const it = this.T.items.find(x => x.id === r.used[0]); if (r.soft && r.used.length === 1 && it && !it.asks.includes(bare(q)) && !this.full(u)) this.save([{ set: this.mk(u, { k: 'pair', q: bare(q), ref: it.id }) }]);
    u.cared = 0; this.care(u, 'praise');
  }
  /* 푕괸 = 펭귄: 확인받은 비슷한 말은 같은 말로 외운다 */
  same(u, L) { const o = L.filter(([a, b]) => a !== b && !this.T.alias.has(this.T.last(a))).map(([a, b]) => ({ set: this.mk(u, { k: 'alias', a, b }) })).filter(x => x.set); if (o.length && !this.full(u, o.length)) this.save(o); }
  forget(u, b) {
    const m = b.match(/^(.+?)(?:에 대한 거|에 대해서?|는 거|은|는|을|를)?\s(?:다 |전부 )?(?:잊어|까먹어|지워)(?:줘|버려| 줘)?$/); if (!m) return false;
    const s = personal(m[1], u.name), k = this.T.key(s), h0 = this.T.items.filter(i => i.key === k || i.k === 'qa' && this.T.key(i.text) === k || bare(i.text) === bare(s)), docs = h0.filter(i => i.doc), own = this.T.docs.find(d => bare(d.title) === bare(s)), h = own ? [own.rec] : h0.filter(i => !i.doc).map(i => i.rec);
    if (!h.length && docs.length) { this.say(`그건 읽은 글에 나온 내용이야. 지식장에서 글을 찾아 잊게 할 수 있어.`); return true; }
    if (!h.length) { this.say(`${s}? 원래 모르는 거야.`); return true; }
    const n = this.drop(u, h); this.say(n ? `${s}에 대해 배운 ${n}개를 잊었어.${n < h.length ? ' 나머지는 다른 친구가 가르친 거라 남겨 뒀어.' : ''}` : '그건 가르쳐 준 친구나 관리자만 잊게 할 수 있어.'); return true;
  }
  chat(u, t, sure) {
    { const r = TALKER.plan(this.T, t, { ...(u.talk || {}), know: false }, { force: true }); if (r) return this.speakOut(u, r, !sure && bare(t).split(' ').length > 2 && this.T.readTeach(t) ? [['이 말 외워 둬', [u.id], () => this.learn(u, { k: 'fact', text: bare(personal(t, u.name)) })]] : []); }
    const ks = subjects(this.T, t), its = this.T.items.filter(i => i.key && ks.includes(i.key) && i.f && !i.f.s.includes(' ')), it = Math.random() < .5 ? its[Math.random() * its.length | 0] : null; this.mood(this.voice?.topic(t).sad ? 'huh' : 'happy', it ? [it.id] : []);
    const acts = !sure && bare(t).split(' ').length > 2 ? [['이 말 외워 둬', [u.id], () => this.learn(u, { k: 'fact', text: bare(personal(t, u.name)) })]] : [];
    this.tell({ mode: 'C', x: (bare(t).replace(/^티코야?,? +| +티코야?$/g, '') || bare(t)).replace(/\|/g, ' ').slice(0, 60) + (it && !sure ? '|' + it.text : '') }, FALL(), { again: false, acts });
  }
  hear(u, raw, ch) {
    if (ch !== 'talk' && isText(raw) && !(SOS.test(raw) && raw.length < 600)) {
      this.ch = ch; const n = raw.trim().length; this.say(`${clean(raw).slice(0, 70)}…\n(긴 글 ${n.toLocaleString('ko')}자)`, { u });
      if (ch === 'teach') return this.study1(u, raw); return this.say('긴 글이네! 읽고 외워 둘까?', { acts: [['응, 읽고 외워', [u.id], () => this.study1(u, raw)]] });
    }
    const t = clean(raw).slice(0, 500), b0 = bare(t); if (!t.trim()) return; this.ch = ch;
    if (SOS.test(t)) {                                // 힘든 말에는 그 사람에게만 답한다
      if (ch === 'talk') this.say(t, { u }); else u.send({ t: 'say', m: { id: uid(), who: u.id, n: u.name, text: t, ch, acts: [] } });
      return u.send({ t: 'say', m: { id: uid(), who: 'tico', n: '티코', text: SOSTEXT, ch, tag: '너에게만 보이는 말', acts: [] } });
    }
    this.say(t, { u }); if (ch === 'talk') return; if (this.forget(u, b0)) return;
    const w = F.wants(t); if (w) return this.look(u, w);
    if (ch === 'teach') this.lesson(u, t); else { u.last = null; this.question(u, t); }
  }
  /* 웹에서 찾아보기: 부탁받았을 때만 찾고, 어디서 봤는지 꼭 보여 준다 */
  look(u, w, miss) {
    if (w.again) { const q = u.last || u.found; if (!q) return this.say('뭘 찾아볼까? "고래 검색해 줘"처럼 말해 줘!'); w = F.guard(q); }
    if (w.bad) { this.mood('huh'); return this.say(w.bad); } const q = w.q, now = Date.now(), ch = this.ch, h = this.heard, back = f => { this.ch = ch; this.heard = h; try { return f(); } finally { this.heard = null; } };
    u.looks = (u.looks || []).filter(t => now - t < 6e5); this.looks = (this.looks || []).filter(t => now - t < 6e4); if (u.looks.length && !miss && now - u.looks[u.looks.length - 1] < 2000 || u.looks.length >= 20 || this.looks.length >= 40 || miss && now < (this.rest || 0)) return miss ? miss() : this.say('잠깐, 너무 많이 찾아서 숨이 차! 조금 있다가 다시 부탁해 줘.'); u.looks.push(now); this.looks.push(now);
    this.mood('think'); this.cast({ t: 'typing', ch }); this.wait++;
    this.line = this.line.then(() => this.find(this.T, q)).then(r => {
      if (!r && miss) return void back(miss); if (!r) { this.mood('huh'); u.last = q; return this.say(`${WEB}에서 "${bare(q)}"${tail(bare(q)) ? '을' : '를'} 찾아봤는데, 딱 맞는 글을 못 찾았어. 다른 낱말로 부탁해 줄래?`, { ch, acts: [this.teachMe(q)] }); }
      u.last = null; u.found = q; u.ctx = { s: r.title, q, f: null, used: [] }; this.mood('happy');
      back(() => this.say(`${r.exact ? miss ? '몰라서 찾아봤어! ' : '찾았어! ' : `콕 집어 답하는 말은 못 찾았지만, "${r.title}" 글에는 이렇게 나와. `}${r.text}`, { ch, src: r.src, tag: '웹에서 찾은 말', acts: [['이거 외워 둬', null, p => { this.ch = 'teach'; this.doneAsk(q); this.study1(p, r.full); }], ...(miss ? [this.teachMe(q)] : [])] }));
    }).catch(e => { console.error('찾아보기 오류', e.message); this.rest = Date.now() + 6e4; u.last = q; if (miss) return void back(miss); this.mood('huh'); this.say(`지금은 ${WEB}에 닿지 않아. 조금 있다가 다시 부탁해 줘!`, { ch }); }).finally(() => { this.wait--; });
  }
  teachMe(q) { return ['내가 가르쳐 줄게', null, p => { this.ch = 'teach'; this.setPend(p, q); this.say(`좋아, ${p.name}! "${bare(q)}"의 답을 알려 줘.`); }]; }
  lookUp(u, q) { u.last = q; const g = F.guard(q); return g.q ? [[`${WEB}에서 찾아보기`, null, p => this.look(p, g)]] : []; }
  /* 붙여넣은 긴 글: 글째로 기억하고, 읽으면서 사실을 뽑는다 */
  study1(u, raw) {
    const g = uid(), p = pack(this.T, raw, g); if (!p) return this.say('글에서 읽을 만한 문장을 못 찾았어.'); this.setPend(u);
    const full = p.parts.map(x => x.text).join(''), old = this.T.docs.find(d => this.recs.filter(r => r.g === d.id).sort((a, b) => a.i - b.i).map(r => r.text).join('') === full); if (old) { this.mood('happy'); return this.say(`"${old.title}"${tail(old.title) ? '은' : '는'} 이미 읽은 글이야!`); }
    if (this.recs.reduce((a, r) => a + (r.k === 'doc' ? r.text.length : 0), 0) + full.length > 300000) { this.mood('huh'); return this.say('읽은 글이 너무 많아서 더는 못 외우겠어. 지식장에서 안 쓰는 글을 잊게 해 줘.'); } if (this.full(u, p.parts.length)) return;
    const rs = p.parts.map(x => this.mk(u, x)).filter(Boolean); this.save(rs.map(set => ({ set }))); u.ctx = { doc: g, s: p.d.ent || p.d.cast[0] }; this.mood('happy', this.T.items.filter(i => i.doc === g).slice(0, 40).map(i => i.id));
    this.say(report(p.d) + (raw.length > LONG ? ' 너무 길어서 앞의 10만 자까지만 읽었어.' : ''), { acts: [...hints(p.d).map(q => [q, null, w => { this.ch = 'ask'; w.ctx = { ...w.ctx, doc: g }; w.send({ t: 'go', tab: 'ask' }); this.say(q, { u: w }); this.question(w, q); }]), ['방금 글 잊어', [u.id], () => { this.save(rs.map(r => ({ del: r.id }))); this.say('잊었어. 안 읽은 걸로 할게.'); }]] });
  }
  told(u, d, q) { this.mood(d.miss ? 'huh' : 'happy', d.used); u.ctx = { s: d.s || u.ctx?.s, q, f: parse(q), used: d.used, doc: d.doc, at: d.at }; return this.tell(null, d.say, { tag: d.tag, acts: d.miss ? this.lookUp(u, q) : [] }); }
  /* 교육 탭: 하는 말은 모두 가르치는 말 */
  lesson(u, t) {
    if (/임[.!]?$/.test(t)) t = unslang(t);
    const p = personal(t, u.name), b = bare(p), r = this.T.readTeach(p), q = this.pend.get(u.id);
    if (!q && !(r && r.k !== 'fact') && this.feelOut(u, t, /^(call|greet|bye|thanks|sorry|praise|scold|repair|laugh|wow|sigh|yes|no|doubt|dunno|what|noise|tease|love|bored|danger|secret|selfneg)$/)) return;
    if (isQuestion(t) && !(r && r.k !== 'fact')) { this.mood('huh'); return this.say('그건 물어보는 말 같아! 질문은 질문 탭에서 하면 돼.', { acts: [['질문 탭에서 물어보기', [u.id], w => { this.ch = 'ask'; w.send({ t: 'go', tab: 'ask' }); this.say(t, { u: w }); this.question(w, t); }], ...(b.split(' ').length > 1 ? [['이 말 그대로 외워', [u.id], () => this.learn(u, { k: 'fact', text: b })]] : [])] }); }
    this.setPend(u);
    if (q && /^(아니|아냐|됐어|몰라|나도 몰라|취소|괜찮아|그만)/.test(b)) return this.say('알겠어, 나중에 가르쳐 줘.');
    if (r && r.k !== 'fact') return this.learn(u, r);
    if (q) {
      if (r) { const w = this.T.words(this.T.content(q).join(' ')); return this.learn(u, r, this.T.words(r.text).some(x => w.includes(x)) ? q : null); }
      const as = asFact(q, p); if (as) { this.doneAsk(q); return this.learn(u, { k: 'fact', text: as }); }
      return this.learn(u, { k: 'qa', q: bare(q), a: p });
    }
    const many = this.T.readBulk(p); if (many.length > 1) return this.bulk(u, t);
    const ps = r && parts(this.T, p); if (ps && !ps.some(x => this.T.conflict({ k: 'fact', text: x }))) return this.several(u, ps);
    if (r) return this.learn(u, r);
    if (b.split(' ').length > 1) return this.learn(u, { k: 'fact', text: b });
    this.mood('huh'); this.say(`${b}? 그게 뭔지 "${b}${tail(b) ? '은' : '는'} 무엇이야"처럼 가르쳐 줘!`);
  }
  /* 한 문장에 든 여러 가지: "판다는 포유류이고 대나무를 먹는다" → 둘로 나눠 외우기 */
  several(u, L) {
    const rs = L.filter(x => !this.T.same({ k: 'fact', text: x })).map(x => this.mk(u, { k: 'fact', text: x })).filter(Boolean); if (!rs.length) { this.mood('happy'); return this.say('응, 그건 이미 다 알고 있어!'); } if (this.full(u, rs.length)) return;
    this.save(rs.map(set => ({ set }))); this.mood('happy', rs.map(r => r.id)); this.recall(u, rs[0].text, { used: rs.map(r => r.id) }); this.say(`한 번에 ${rs.length}가지나 배웠어!`, { steps: rs.map(r => speak(r.text)), acts: [['방금 거 취소', [u.id], () => { this.save(rs.map(r => ({ del: r.id }))); this.say('취소했어. 없던 걸로 할게.'); }]] });
  }
  /* 질문 탭: 묻고, 부탁하고, 수다 떨기. 여기서는 아무것도 외우지 않는다 */
  /* 눈치: 말뜻과 앞 대화를 읽어 대답을 조립한다. 지식으로 답할 말이면 false */
  feelOut(u, t, only) {
    const p = personal(t, u.name), h = TALKER.read(t), st = u.talk || {}, hour = +new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Seoul' }).format(new Date()); if (only && !(only.test(h.act) && h.p > .7)) return false;
    if (!only && !st.ask) { const top = this.T.search(bare(p))[0]; if (top && top.cov >= 1.4 && !top.it.rec.seed && !top.it.doc || command(this.T, t, u.ctx) || wish(this.T, p) || /끝말 ?잇기/.test(t)) return false; if (!(h.act === 'opinion' && h.p > .6 && /(무슨|어떤|제일).*좋아|좋아.*(중에|아니면)/.test(t)) && !/^(call|greet|bye|thanks|sorry|praise|laugh|wow|sigh|yes|no|dunno|what|danger|repair|know|teach|secret|bored)$/.test(h.act) && !(h.act === 'doubt' && bare(t).length < 6) && !(h.act === 'tome' && !/^(너|넌|네)/.test(bare(t))) && (h.p < .97 || /\d/.test(t)) && (z => z && (z.say && !z.unknown || z.r?.type === 'answer'))(think(this.T, t, u.ctx, this.env(u)))) return false; if (h.p < .5 && isQuestion(t) && think(this.T, t, u.ctx, this.env(u))?.say) return false; if (!/^(know|teach)$/.test(h.act) && h.p < .8 && bare(t).length > 3 && isQuestion(t) && this.T.ask(p).type === 'answer') return false; }
    const r = TALKER.plan(this.T, t, st, { h, hour }); return r ? this.speakOut(u, r, r.learn ? [['이 말 외워 둬', [u.id], () => this.learn(u, { k: 'fact', text: bare(p) })]] : []) : false;
  }
  speakOut(u, r, acts = []) { u.talk = r.state; this.mood(r.sad ? 'huh' : 'happy'); if (r.go) u.send({ t: 'go', tab: 'play' }); this.tell(null, r.say, { tag: r.tag, acts }); return true; }
  question(u, t) {
    t = unslang(t); if (lone(this.T, u.ctx) && /^(누구야|누구세요|이름이? 뭐야|몇 살이야)\??$/.test(t)) t = '너는 ' + t;
    WORDS ??= new Words(require('./words.json')); const nv = F.novel(this.T, t, u.talk, { words: WORDS.all, used: w => TALKER.used(w), talk: w => TALKER.read(w).p >= .7, verb: w => TALKER.verb(w) }); if (nv?.known) t = `${nv.known}${tail(nv.known) ? '은' : '는'} 뭐야?`; else if (nv) { const nw = nv.q; u.last = nw; const g = F.auto(nw), miss = () => { this.mood('huh'); this.addAsk(u, nw); this.say(`"${nw}"${tail(nw) ? '은' : '는'} 처음 듣는 말이야. 뭔지 알려 줄래?`, { acts: [this.teachMe(nw)] }); }; return g ? this.look(u, g, miss) : miss(); }
    if (this.feelOut(u, t)) return; t = addJosa(this.T, t); u.talk = { ...(u.talk || {}), know: true, ask: null, offer: null, guess: null, prev: t, act: 'know', said: '' };
    const lex = this.voice?.words.C, c = this.voice ? this.voice.isChat(t) : 0, f = c >= .6 ? null : this.T.fix(t, w => !!lex?.has(w) || common(w)), sure = f?.sure.length ? f.sure : null;
    this.heard = sure || f?.maybe.length ? { raw: personal(t, u.name), sure, maybe: f.maybe, tag: sure ? sure.map(([a, b]) => `"${a}"${tail(a) ? '을' : '를'} "${b}"${tail(b) && tail(b) !== 8 ? '으로' : '로'} 알아들었어`).join(', ') : '' } : null;
    try { this.reply2(u, f ? f.text : t); } finally { this.heard = null; }
  }
  reply2(u, t) {
    const b0 = bare(t), p = personal(t, u.name), b = bare(p), top = this.T.search(b)[0], r = this.T.readTeach(p), qn = isQuestion(t);
    if (/끝말 ?잇기/.test(b0)) { this.mood('happy'); u.send({ t: 'go', tab: 'play' }); return this.say('끝말잇기 좋아! 끝말잇기 탭에서 하자.'); }
    const cmd = command(this.T, t, u.ctx); if (cmd) return this.told(u, cmd, p);
    const w = this.voice && wish(this.T, p), hm = this.heard?.maybe || []; if (w?.unknown) { this.mood('huh'); return this.say(`${w.unknown}? 아직 몰라서 이야기를 못 지어. 먼저 가르쳐 줘!`, { acts: hm.map(([a, b]) => [`혹시 "${b}"?`, null, q => { this.same(q, [[a, b]]); this.question(q, t.replace(a, b)); }]) }); } if (w) { this.mood('happy', w.used.map(i => i.id)); return this.tell({ mode: w.mode, x: [b0.slice(0, 40), ...w.used.map(i => i.text)].join('|') }, w.text, { tag: w.story ? '지어낸 이야기' : undefined }); }
    if (top && top.cov >= 1.4 && !top.it.rec.seed && !top.it.doc) return this.answer(u, p);
    const m = think(this.T, t, u.ctx, this.env(u, this.voice ? this.voice.isChat(t) : 0));
    if (this.T.docs.length && (qn || m?.unknown) && !(m?.say && !m.unknown)) { const q = m?.heard || m?.q || p, d = docAsk(this.T, q, u.ctx), r0 = d && !m?.unknown ? m?.r || this.T.ask(m?.q || p) : null; if (d && (r0?.type !== 'answer' || r0.soft || d.own && !d.miss)) return this.told(u, d, q); }
    if (m?.say) {
      const go = m.unknown && F.auto(m.unknown), miss = () => {
      this.mood(m.unknown || m.no ? 'huh' : 'happy', m.used || []); if (m.unknown) { this.addAsk(u, m.unknown); this.recall(u, m.unknown, { used: m.used }); }
      return this.tell(null, m.say, { acts: m.unknown ? [...this.lookUp(u, m.unknown), this.teachMe(m.unknown)] : [] }); }; if (go) { u.last = m.unknown; return this.look(u, go, miss); } return miss();
    }
    if (m) { if (m.heard) this.heard = { ...(this.heard || {}), sure: this.heard?.sure, maybe: this.heard?.maybe || [], raw: this.heard?.raw || p, tag: [this.heard?.tag, `"${bare(m.heard)}"라는 말로 알아들었어`].filter(Boolean).join(' · ') }; return this.answer(u, m.q, m.r); }
    if (top && top.cov >= 1.4) return this.answer(u, p);
    const known = subjects(this.T, p).length, like = this.voice ? this.voice.isChat(t) : 0;
    const s = (this.voice ? TALK.slice(0, 1) : TALK).find(x => x[0].test(b0)); if (s && (!r || qn) && t.length < 20) { this.mood('happy'); return this.say(s[1](this, u)); }
    if (like >= (known ? .95 : .6)) return this.chat(u, t, true);
    if (this.voice && !qn && (this.voice.topic(t).feel[0] !== '모름' || /[가-힣](어|어요|다)$/.test(b0) && tail(b0.replace(/(어|어요|다)$/, '')) === 20 && !/(있|없)\S*$/.test(b0)) && this.T.ask(p).type !== 'answer') return this.chat(u, t);
    if (r && r.k !== 'fact' && !qn) return this.say('가르쳐 주는 말이구나! 교육 탭에서 알려 주면 외울게.', { acts: [['지금 외워', [u.id], () => this.learn(u, r)]] });
    if (this.voice && !qn && (r ? NOW.test(b0) : !known || b.split(' ').length > 2)) return this.chat(u, t);
    this.answer(u, p);
  }
  bulk(u, text) {
    if (isText(text)) { this.ch = 'teach'; return this.study1(u, text); }
    const seen = new Set(), rs = this.T.readBulk(text).map(r => { for (const f of FIELDS[r.k]) r[f] = personal(r[f], u.name); return r; }).filter(r => { const l = JSON.stringify(FIELDS[r.k].map(f => r[f])); if (seen.has(l) || r.k !== 'alias' && this.T.same(r)) return false; seen.add(l); return true; }).map(r => this.mk(u, r)).filter(Boolean);
    if (!rs.length) return u.send({ t: 'note', text: '새로 배울 게 없어. 다 아는 거야!' }); if (this.full(u, rs.length)) return;
    this.save(rs.map(set => ({ set }))); rs.forEach(r => r.k === 'qa' && this.doneAsk(r.q)); u.back = rs.map(r => ({ del: r.id })); u.send({ t: 'note', text: `${rs.length}개를 가르쳤어!`, undo: true }); this.mood('happy', rs.slice(0, 40).map(r => r.id));
    this.say(`${u.name}${tail(u.name) ? '이' : '가'} 한꺼번에 ${rs.length}개를 가르쳐 줬어!`);
  }
  /* 끝말잇기: 판은 사람마다 따로, 순위는 다 같이 */
  chain(u, m) {
    WORDS ??= new Words(require('./words.json')); const g = chainAct(u.game, m, WORDS, () => learnedOf(this.T)); if (!g) return; u.game = g; const v = g.view(); u.send({ t: 'play', s: v });
    if (m.a !== 'hint') u.send({ t: 'mood', mood: v.mood, ids: this.T.items.filter(i => i.key && v.log.length && i.f.s === v.log[v.log.length - 1].w).map(i => i.id) });
    if (v.over && !g.counted) { g.counted = true; const old = this.rank.find(r => r.id === u.id) || { best: 0, win: 0 }, r = { id: u.id, n: u.name, best: Math.max(old.best, v.score), win: old.win + (v.over === 'win' ? 1 : 0) }; if (v.score) { this.rank = [...this.rank.filter(x => x.id !== u.id), r].sort((a, b) => b.best - a.best || b.win - a.win).slice(0, 200); this.cast({ t: 'rank', rank: this.rank.slice(0, 10) }); this.touch(); } }
  }
  /* 쓰다듬기(pet)와 칭찬(praise): 모두의 화면에서 티코가 기뻐한다 */
  async care(u, k) {
    const now = Date.now(); if (now - (u.cared || 0) < 1100) return; u.cared = now; const i = k === 'praise' ? 1 : 0; this.love[i] = Math.min(1e5, this.love[i] + 1); this.touch(); const love = this.love.slice();
    let line = (i ? PRAISE : PET)[Math.random() * (i ? PRAISE : PET).length | 0]; if (i && this.voice && !this.wait) line = await this.voice.write('C', '칭찬해', line, { tries: 2 }).catch(() => line);
    this.cast({ t: 'love', k: i ? 'praise' : 'pet', who: u.id, n: u.name, line, love });
  }
  /* 채팅 지우기: 자기 말이거나 관리자 */
  rub(u, id) { const m = this.log.find(x => x.id === id); if (!m || m.ch !== 'talk' || !u.admin && m.who !== u.id) return; this.log = this.log.filter(x => x !== m); this.cast({ t: 'rubbed', id }); this.touch(); }

  /* ---- 화면에서 온 요청 ---- */
  handle(u, m) {
    const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
    this.ch = 'teach';
    switch (m.t) {
      case 'say': return this.hear(u, str(m.text, m.ch === 'talk' ? 1000 : LONG), CH.includes(m.ch) ? m.ch : 'ask');
      case 'rub': return this.rub(u, str(m.id, 40));
      case 'act': return this.act(u, str(m.id, 40), m.i);
      case 'play': return ['start', 'word', 'vouch', 'hint', 'quit'].includes(m.a) ? this.chain(u, { a: m.a, lv: m.lv, w: str(m.w, 30) }) : undefined;
      case 'love': return void this.care(u, m.k);
      case 'cancel': return this.setPend(u);
      case 'undo': return this.undo(u);
      case 'qa': { const q = bare(personal(str(m.q, 300), u.name)), a = clean(personal(str(m.a, 500), u.name)); if (q && a) { const as = asFact(q, a); if (as) this.doneAsk(q); this.learn(u, as ? { k: 'fact', text: as } : { k: 'qa', q, a }); } return; }
      case 'bulk': return this.bulk(u, str(m.text, 100000));
      case 'del': { const r = SEEDS.find(s => s.id === m.id) || this.recs.find(x => x.id === m.id); if (r && !this.drop(u, [r])) u.send({ t: 'note', text: '가르친 친구나 관리자만 지울 수 있어.' }); return; }
      case 'edit': {
        const old = SEEDS.find(s => s.id === m.id) || this.recs.find(x => x.id === m.id), txt = personal(str(m.text, 600), u.name); if (!old || !bare(txt)) return;
        if (!this.own(u, old)) return u.send({ t: 'note', text: '가르친 친구나 관리자만 고칠 수 있어.' });
        const seed = SEED.has(old.id), n = this.T.readTeach(txt) || { k: 'fact', text: bare(txt) }, set = tidy({ ...n, id: seed ? uid() : old.id, t: seed ? Date.now() : old.t, by: seed ? u.id : old.by, n: seed ? u.name : old.n });
        if (set) this.save([...(seed ? [{ set: this.mk(u, { k: 'hide', ref: old.id }) }] : []), { set }]); return;
      }
      case 'wipe': {
        if (!u.admin) return; const old = this.recs.slice(), hs = [this.mk(u, { k: 'hide', ref: '*' })];
        this.save([...old.map(r => ({ del: r.id })), ...hs.map(set => ({ set }))]); u.back = [...hs.map(h => ({ del: h.id })), ...old.map(set => ({ set }))]; u.send({ t: 'note', text: '모두 잊었어.', undo: true }); return this.say('어… 머릿속이 새하얘졌어. 처음부터 다시 가르쳐 줘!');
      }
    }
  }
  /* 서버가 잠들어 지식이 사라졌을 때, 친구 브라우저의 사본으로 채우기 */
  merge(c) {
    const l = loveOf(c.love); if (l && l[0] + l[1] > this.love[0] + this.love[1]) { this.love = l; this.touch(); }
    const have = new Set([...this.recs.map(r => r.id), ...this.gone, ...(Array.isArray(c.gone) ? c.gone.slice(-1000) : [])]);
    const add = c.recs.slice(0, MAX * 2).map(tidy).filter(r => r && !SEED.has(r.id) && !have.has(r.id) && have.add(r.id)).slice(0, Math.max(0, MAX - this.recs.length));
    if (add.length) { const now = Date.now(); add.forEach(r => { r.t = Math.min(r.t, now); }); this.save(add.map(set => ({ set }))); this.recs.sort((a, b) => a.t - b.t); }
  }
}
module.exports = { Room, tidy, cleanName, personal, MAX };
