/* 티코의 뇌: 문장 이해(규칙) + 직접 학습하는 작은 신경망 + 이어서 생각하기(추론). 외부 AI를 쓰지 않는다. */
(function (root) {
'use strict';

/* ---------- 한글 다루기 ---------- */
const clean = s => String(s).normalize('NFC').replace(/[“”"「」『』]/g, '').replace(/\s+/g, ' ').trim();
const bare = s => clean(s).replace(/[.!?？！。~…,]+$/g, '').trim();
const syl = c => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? n : -1; };
const tail = w => { const n = syl(w[w.length - 1] || ''); return n < 0 ? 0 : n % 28; };   // 받침 번호
const JM = new Map();
const jamo = w => { let v = JM.get(w); if (v === undefined) { if (JM.size > 40000) JM.clear(); JM.set(w, v = jamo0(w)); } return v; };
const jamo0 = w => [...w].map(c => { const n = syl(c); if (n < 0) return c.toLowerCase();
  const t = n % 28; return String.fromCharCode(0x1100 + (n / 588 | 0), 0x1161 + ((n % 588) / 28 | 0)) + (t ? String.fromCharCode(0x11a7 + t) : ''); }).join('');
const JOSA = ['에서는', '에게는', '으로는', '한테는', '에서', '에게', '한테', '으로', '까지', '부터', '보다', '처럼', '이랑', '하고', '에는', '은', '는', '이', '가', '을', '를', '의', '에', '와', '과', '도', '로', '랑', '만'];
const NEED = { '은': 1, '이': 1, '을': 1, '과': 1, '으로': 1, '이랑': 1, '으로는': 1, '이라는': 1, '는': 0, '가': 0, '를': 0, '와': 0, '랑': 0, '로': 0, '라는': 0 };
function split(w) {                                   // 단어 → [몸통, 조사]
  for (const j of JOSA) if (w.length > j.length && w.endsWith(j)) {
    const st = w.slice(0, -j.length), t = tail(st);
    if (syl(st[st.length - 1]) < 0 || !(j in NEED) || (NEED[j] ? t > 0 : t === 0 || (j === '로' && t === 8))) return [st, j];
  }
  return [w, ''];
}
const stem = w => split(w)[0];

function simWord(a, b) {
  if (a === b) return 1;
  const x = jamo(a), y = jamo(b); let p = 0;
  while (p < x.length && p < y.length && x[p] === y[p]) p++;
  const pre = 2 * p / (x.length + y.length);
  if (Math.min(x.length, y.length) < 5) return pre;
  let row = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) { let d = row[0]; row[0] = i;
    for (let j = 1; j <= y.length; j++) { const t = row[j]; row[j] = Math.min(t + 1, row[j - 1] + 1, d + (x[i - 1] === y[j - 1] ? 0 : 1)); d = t; } }
  const lev = 1 - row[y.length] / Math.max(x.length, y.length);
  return Math.max(pre, lev >= .78 ? lev : 0);
}

/* 비슷한 소리: 바꿔 쓰기 쉬운 자모는 조금만 다른 것으로 친다 */
const SOUND = new Map(), group = (base, sets, c) => sets.forEach(g => [...g].forEach(a => [...g].forEach(b => { if (a !== b) SOUND.set(cj(base, a) + cj(base, b), c); }))), LJ = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', VJ = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', TJ = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'], cj = (b, c) => b === 'L' ? String.fromCharCode(0x1100 + LJ.indexOf(c)) : b === 'V' ? String.fromCharCode(0x1161 + VJ.indexOf(c)) : String.fromCharCode(0x11a7 + TJ.indexOf(c));
group('L', ['ㄱㄲㅋ', 'ㄷㄸㅌ', 'ㅂㅃㅍ', 'ㅅㅆ', 'ㅈㅉㅊ'], .3); group('L', ['ㅇㅎ', 'ㄴㄹ', 'ㅅㅈㅊ', 'ㄴㄷ'], .7);
group('V', ['ㅓㅗ', 'ㅡㅜ', 'ㅡㅓ', 'ㅏㅓ', 'ㅐㅣ', 'ㅗㅜ', 'ㅏㅐ', 'ㅓㅔ', 'ㅖㅕ'], .6); group('V', ['ㅐㅔㅒㅖ', 'ㅙㅚㅞㅟ', 'ㅟㅣㅢ', 'ㅏㅑ', 'ㅓㅕ', 'ㅗㅛ', 'ㅜㅠ', 'ㅏㅘ', 'ㅓㅝ', 'ㅡㅢ', 'ㅔㅚㅞ', 'ㅐㅙ'], .25);
group('T', ['ㄱㄲㅋㄳㄺ', 'ㄷㅅㅆㅈㅊㅌㅎ', 'ㅂㅍㅄㄿ', 'ㄴㄵㄶ', 'ㄹㄼㅀㄽㄾ', 'ㅁㄻ'], .2); group('T', ['ㄴㅁㅇ'], .5);
function soundSim(a, b) {
  const F = c => c >= '\u11a8' && c <= '\u11c2' ? .6 : 1; let row = [0]; for (let j = 1; j <= b.length; j++) row[j] = row[j - 1] + F(b[j - 1]);
  for (let i = 1; i <= a.length; i++) { let d = row[0]; row[0] += F(a[i - 1]); for (let j = 1; j <= b.length; j++) { const t = row[j], x = a[i - 1], y = b[j - 1]; row[j] = Math.min(t + F(x), row[j - 1] + F(y), d + (x === y ? 0 : SOUND.get(x + y) ?? 1.1)); d = t; } }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}
const josa = (w, j) => { const P = [['은', '는'], ['이', '가'], ['을', '를'], ['과', '와'], ['으로', '로'], ['이랑', '랑']], p = P.find(x => x.includes(j)); return p ? (j === '으로' || j === '로') && tail(w) === 8 ? '로' : p[tail(w) ? 0 : 1] : j; };

/* ---------- 문장 읽기 ---------- */
const WH = /^(뭐|뭘|뭔|무엇|무슨|누구|누가|어디|언제|왜|몇|어떻게|어떤|얼마|어느|어때)/;
const WHPICK = /^(무슨|어떤|어느|몇)$/;
const FILL = /^(좀|혹시|그럼|그러면|근데|그런데|티코야|야|음|아|대해|대해서|대한|관해|관해서|알려줘|알려줄래|알려|말해줘|말해|말해봐|설명해줘|설명해|설명|가르쳐줘|가르쳐|줘|줄래|주세요|알아|아니|있는지|거야|거|게|것|건|수|때|다|전부|모두)$/;
const ADJ = new Set('좋,작,많,같,높,낮,밝,넓,깊,늦,젊,짧,얇,맑,붉,검,굵,좁,얕,싫,괜찮,사,가,오,먹,쓰,타,보,주,읽,걷,뛰,부르,만드,배우,마시,입,자,흐르,빛나,뜨,피,나오,들어가,자라,지나,모르,아,믿,듣,웃,우,노,달리,다니,움직이,키우,지키,잡,찾,만나,기다리,그리,지나가,돌아다니,내리,올라가,흔들리,열리,부,빛내,생기,태어나,일어나,떨어지,구하,모으,숨,얻,느끼,보이,들리,불리,쓰이,나누,바꾸,도와주'.split(','));
const isMod = st => (/(하|있|없|되|시키|나오|들어가|[어해러려워져겨]지)$/.test(st) || /[^강망송]아지$/.test(st)) && st.length > 1 || ADJ.has(st) || st === '하' || st === '있' || st === '없';
const VERB = /(다|어|아|해|여|니|까|요|지|나|냐|라|워|와|려|져|켜|려|셔)$/;
const NEG = /(아니|않|못\s?|못하|없)|(^|\s)안\s/;
const COP = /(이었습니다|였습니다|입니다|이라고 해|라고 해|이에요|이예요|예요|에요|이었어|였어|이었다|였다|이란다|란다|이야|야|이지|이다|임)$/;

function topic(ws) {
  for (let i = 0; i < ws.length; i++) { const [st, j] = split(ws[i]); if (/(은|는)$/.test(j) && !WH.test(st) && !(isMod(st) && !(i === 0 && /^(피|은하|빙하|안드로메다은하|지하|배우|간호사)$/.test(st)))) return [i, st]; }
  for (let i = 0; i < ws.length; i++) { const [st, j] = split(ws[i]); if (/^(이|가)$/.test(j) && !WH.test(ws[i]) && ws[i + 1] && !/^아니/.test(ws[i + 1])) return [i, st]; }
  return null;
}
const PM = new Map();
function parse(text) { let r = PM.get(text); if (r === undefined) { if (PM.size > 6000) PM.clear(); PM.set(text, r = parse0(text)); } return r && { ...r, vals: r.vals.slice() }; }
function parse0(text) {                                // "S는 P" → {s, p, vals, cop, neg}
  const t = bare(text), ws = t.split(' '), tp = topic(ws);
  if (!tp || tp[0] === ws.length - 1) return null;
  const s = [...ws.slice(0, tp[0]), tp[1]].join(' '), p = ws.slice(tp[0] + 1).join(' ');
  const r = { s, p, vals: [], cop: false, neg: NEG.test(p) };
  const na = p.match(/^(.+?)(이|가)\s?아니(야|다|에요|예요|지|었어|ㅂ니다)?$/) || p.match(/^(.+?)(이|가)\s?아닙니다$/);
  if (na) { r.cop = true; r.vals = [na[1]]; return r; }
  if (r.neg) return r;
  const m = p.match(COP);
  if (m && m.index > 0) {
    const v = p.slice(0, m.index);
    r.cop = true; r.vals = [v];
    if (/^이/.test(m[0]) && tail(v)) r.vals.unshift(v + '이');
  } else if (/..다$/.test(p) && !tail(p.slice(0, -1)) && !/(하|크|르|쁘|프|리|시|세|차|짜|싸|희|끄|뜨|니|치|지|되|이)다$/.test(p)) { r.cop = true; r.vals = [p.slice(0, -1)]; }
  else if (/^[^\s]{1,12}$/.test(p) && !/([다어아해요까워려져켜셔커써]|빨라|달라|몰라|올라)$/.test(p)) { r.cop = true; r.vals = [p]; }
  return r;
}
const cop = v => v + (tail(v) ? '이야' : '야');
function speak(text) {                                // 배운 문장을 티코 말투로 + 나/너 바꾸기
  let t = bare(text);
  const m = t.match(/(입니다|이에요|이예요|예요|에요|이다)$/);
  if (m) t = cop(t.slice(0, m.index));
  const sw = { '내': '네', '나는': '너는', '난': '넌', '나의': '너의', '내가': '네가', '나': '너', '나를': '너를', '저는': '너는', '제': '네', '제가': '네가', '너는': '나는', '넌': '난', '너의': '나의', '네': '내', '네가': '내가', '너': '나' };
  return t.split(' ').map(w => Object.hasOwn(sw, w) ? sw[w] : w).join(' ');
}
function isQuestion(raw) {
  const t = clean(raw), b = bare(raw);
  if (/[?？]\s*$/.test(t)) return true;
  if (/(알려|말해|설명해|가르쳐)\s?(줘|줄래|주세요|봐|줄 수)/.test(b) || /에 대해(서)?$/.test(b)) return true;
  const ws = b.split(' ');
  if (ws.some(w => WH.test(w)) && /(야|지|어|아|니|까|요|데|냐|해|여|래|대|뭐|디|구|제|왜)$/.test(b) && !/(든지|라도|나)$/.test(b)) return true;
  return /[^아어머주]니$|냐$|나요$|가요$|까요?$/.test(b) && ws.length > 1;
}

const ANT = '크다 작다|빠르다 느리다|길다 짧다|뜨겁다 차갑다|덥다 춥다|무겁다 가볍다|단단하다 부드럽다|높다 낮다|많다 적다|밝다 어둡다|넓다 좁다|두껍다 얇다|강하다 약하다|깨끗하다 더럽다|쉽다 어렵다|비싸다 싸다|멀다 가깝다|깊다 얕다|새롭다 오래되다|있다 없다'.split('|').map(x => x.split(' '));
const APART = [['포유류', '새', '물고기', '곤충', '파충류', '양서류'], ['동물', '식물', '광물', '행성', '나라', '음식'], ['행성', '별', '위성']];
/* 묻는 말에 맞는 답인지: "몇 살까지 살아?"에 "바다에 살아"라고 하지 않기 */
function fitsWh(q, a) {
  if (/(^|\s)(몇|얼마)/.test(q)) return /\d|(^|\s)(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열두|수십|수백|수천)(?=\s|$)|하나|둘|셋|넷|쌍|수많은|[십백천만억] ?(명|개|마리|원|년|킬로|미터)|[수몇일이삼사오육칠팔구십](십|백|천|만)/.test(a);
  if (/(무슨|어떤) 색/.test(q)) return /색|빨갛|빨개|파랗|파래|하얗|하얘|까맣|까매|노랗|노래|푸르|붉|검|희/.test(a);
  if (/(^|\s)언제/.test(q)) return /\d|년|월|일(에|이|야|$)|시(에|야|$)|때|날|봄|여름|가을|겨울|밤|낮|아침|저녁|옛날|어제|오늘|내일|전|후|세기|동안|매일/.test(a);
  if (/(^|\s)어디/.test(q)) return /(에|에서|로|쪽)(\s|$)|곳/.test(a) || /(야|이다|입니다)$/.test(a) && bare(q).split(' ').length > 2; return true;
}

/* ---------- 작은 신경망: 26만 개 숫자를 직접 학습 ---------- */
const F = 8192, D = 32;
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h ^ h >>> 13) >>> 0; };
function feats(text) {
  const o = [], ws = bare(text).toLowerCase().split(' ');
  for (const w of ws) { const s = stem(w); o.push(hash('w' + s) % F, hash('w' + s) % F);
    for (let i = 0; i < w.length - 1; i++) o.push(hash('b' + w.slice(i, i + 2)) % F);
    const j = jamo(s); for (let i = 0; i < j.length - 2; i++) o.push(hash('j' + j.slice(i, i + 3)) % F); }
  return o.length ? o : [0];
}
class Net {
  constructor() { const r = rng(7); this.E = Float32Array.from({ length: F * D }, () => (r() + r() + r() - 1.5) * .5); this.G = new Float32Array(F * D).fill(.05); }
  fwd(fs) { const u = new Float64Array(D), E = this.E; for (const f of fs) for (let k = 0, b = f * D; k < D; k++) u[k] += E[b + k];
    let n = 0; for (let k = 0; k < D; k++) { u[k] /= fs.length; n += u[k] * u[k]; } n = Math.sqrt(n) || 1e-6; for (let k = 0; k < D; k++) u[k] /= n; return { u, n, fs }; }
  vec(t) { return this.fwd(feats(t)).u; }
  back(o, g) { let d = 0; for (let k = 0; k < D; k++) d += g[k] * o.u[k];
    const c = 1 / (o.n * o.fs.length); for (const f of o.fs) for (let k = 0, b = f * D; k < D; k++) { const x = (g[k] - d * o.u[k]) * c; this.G[b + k] += x * x; this.E[b + k] -= .04 * x / Math.sqrt(this.G[b + k]); } }
  step(pairs) {                                       // 질문 ↔ 지식 짝맞추기 (대조 학습)
    const n = pairs.length, T = 8, Q = pairs.map(p => this.fwd(feats(p[0]))), K = pairs.map(p => this.fwd(feats(p[1])));
    const gq = Q.map(() => new Float64Array(D)), gk = Q.map(() => new Float64Array(D)); let loss = 0;
    for (let i = 0; i < n; i++) { const s = K.map(k => T * dot(Q[i].u, k.u)), m = Math.max(...s), e = s.map(v => Math.exp(v - m)), z = e.reduce((a, b) => a + b);
      loss -= Math.log(e[i] / z);
      for (let j = 0; j < n; j++) { const c = T * (e[j] / z - (i === j)) / n; for (let k = 0; k < D; k++) { gq[i][k] += c * K[j].u[k]; gk[j][k] += c * Q[i].u[k]; } } }
    Q.forEach((o, i) => this.back(o, gq[i])); K.forEach((o, i) => this.back(o, gk[i]));
    return loss / n;
  }
}
const dot = (a, b) => { let s = 0; for (let k = 0; k < D; k++) s += a[k] * b[k]; return s; };

/* ---------- 티코 ---------- */
class Tico {
  constructor() { this.recs = new Map(); this.net = new Net(); this.r = rng(99); this.loss = []; this.score = null; this.index(); }
  load(list) { this.recs = new Map(list.map(r => [r.id, r])); this.index(); }
  put(r) { this.recs.set(r.id, r); this.index(); }
  del(id) { this.recs.delete(id); this.index(); }
  index() {
    this.alias = new Map(); this.byKey = new Map(); this.items = []; const hide = new Set(), pairs = [];
    for (const r of this.recs.values()) if (r.k === 'hide') hide.add(r.ref);
    for (const r of this.recs.values()) { if (r.k === 'alias' && !hide.has(r.id) && !(r.seed && hide.has('*'))) this.alias.set(this.last(r.a), this.last(r.b)); else if (r.k === 'pair') pairs.push(r); }
    const by = new Map();
    for (const r of this.recs.values()) if ((r.k === 'fact' || r.k === 'qa') && !hide.has(r.id) && !(r.seed && hide.has('*'))) {
      const it = { id: r.id, k: r.k, text: r.k === 'qa' ? r.q : r.text, a: r.a, rec: r, asks: [] };
      if (r.k === 'fact') { it.f = parse(r.text); if (it.f) it.key = this.key(it.f.s); }
      it.toks = this.words(it.text); this.items.push(it); if (it.key) { if (!this.byKey.has(it.key)) this.byKey.set(it.key, []); this.byKey.get(it.key).push(it); } by.set(r.id, it);
    }
    // 읽은 글에서 뽑은 사실은 직접 배운 것 뒤에 둔다
    this.voc = null; this.vecs = null; this.docs = this.readDocs ? this.readDocs(this.recs.values()) : []; let room = 1500;
    for (const d of this.docs.slice().reverse()) d.facts.forEach((x, n) => { if (room < 1) return; const f = parse(x.text); if (!f) return; const key = this.key(f.s); if (d.kind === '이야기' && this.byKey.get(key)?.some(z => z.doc !== d.id)) return; const it = { id: `${d.id}.${x.l}.${n}`, k: 'fact', text: x.text, rec: d.rec, asks: [], f, key, doc: d.id }; it.toks = this.words(it.text); if (this.byKey.get(key)?.some(z => z.f.cop === f.cop && z.toks.filter(w => it.toks.includes(w)).length >= it.toks.length * .75)) return; room--; this.items.push(it); if (!this.byKey.has(key)) this.byKey.set(key, []); this.byKey.get(key).push(it); });
    for (const p of pairs) { const it = by.get(p.ref); if (it) it.asks.push(p.q); }
    this.df = new Map(); for (const it of this.items) for (const w of new Set(it.toks)) this.df.set(w, (this.df.get(w) || 0) + 1);
    this.vecs = null; this.voc = null;
  }
  canon(w) { let g = 0; while (this.alias?.has(w) && g++ < 5) w = this.alias.get(w); return w; }
  last(w) { w = clean(w).toLowerCase(); return w.endsWith('이') && w.length > 1 && tail(w.slice(0, -1)) ? w.slice(0, -1) : w; }
  key(ph) { const ws = clean(ph).toLowerCase().split(' '); return ws.map((w, i) => this.canon(i < ws.length - 1 ? this.last(stem(w)) : this.last(w))).join(''); }
  words(t) { return bare(t).toLowerCase().split(' ').map(w => this.canon(this.last(stem(w.replace(/[,.?!]/g, ''))))).filter(Boolean); }
  content(t) {                                        // 질문에서 뜻이 있는 단어만
    const ws = bare(t).split(' '), o = [];
    for (let i = 0; i < ws.length; i++) { if (WHPICK.test(ws[i])) { i++; continue; } if (WH.test(ws[i]) || FILL.test(ws[i])) continue; o.push(ws[i]); }
    return o;
  }
  idf(w) { return Math.log(1 + (this.items.length + 1) / ((this.df.get(w) || 0) + .5)); }
  cover(q, d) { let a = 0, z = 0; q.forEach((w, i) => { const g = this.idf(w); let b = 0; for (const x of d) b = Math.max(b, simWord(w, x)); if (b >= (i === q.length - 1 && i && VERB.test(w) ? .39 : .68)) a += g * (b >= .39 && b < .68 ? .9 : b); z += g; }); return z ? a / z : 0; }

  /* 소리·모양이 비슷한 낱말 찾기: 푕괸 → 펭귄 */
  vocab() {
    if (!this.voc) { this.voc = new Map(); const add = w => { if (/^[가-힣a-z0-9]{2,}$/i.test(w) && !this.voc.has(w)) this.voc.set(w, jamo(w)); };
      for (const it of this.items) { const ws = bare(it.text).split(' '); if (it.f) { it.f.s.split(' ').forEach((w, i, a) => add(i < a.length - 1 ? stem(w) : w)); it.f.vals.slice(-1).forEach(v => v.split(' ').forEach(w => add(stem(w)))); } ws.forEach(w => { const [a, j] = split(w); if (j && !isMod(a)) add(a); }); }
      for (const [a, b] of this.alias) { add(a); add(b); } for (const d of this.docs || []) for (const l of d.lines) for (const x of l.toks) { add(x.w); add(x.k); } }
    return this.voc;
  }
  like(w) {                                           // → [가장 비슷한 낱말, 비슷한 정도] (이미 아는 말이면 null)
    const V = this.vocab(); if (w.length < 2 || V.has(w) || V.has(this.last(w)) || [...V.keys()].some(k => w.startsWith(k) || this.last(k) === this.last(w))) return null; const j = jamo(w); let best = null, s1 = 0, s2 = 0;
    for (const [k, kj] of V) { if (Math.abs(kj.length - j.length) > 3) continue; const s = soundSim(j, kj); if (s > s1) { s2 = s1; s1 = s; best = k; } else if (s > s2) s2 = s; }
    return best && s1 >= .75 && s1 - s2 > .04 ? [best, s1] : null;
  }
  fix(text, skip = () => false) {                     // 모르는 낱말을 아는 낱말로 고쳐 읽기
    const sure = [], maybe = []; let t = clean(text).replace(/(^|\s|이|가|은|는)(모|머|뭬|무ㅓ)(야|얌|예요|에요|지|냐)(?=$|[\s?!.~])/g, '$1뭐$3');
    t = t.split(' ').map((w, i, all) => { const m = w.match(/^(.*?)([?？!.,~]*)$/), c = m[1], [a, js] = split(c); if (WH.test(c) || FILL.test(c) || skip(c) || js && a.length === 1 && this.items.some(it => it.f && it.f.s.split(' ').pop() === a)) return w;
      let h = this.like(c), end = ''; if (js) { const g = this.like(a); if (g && (!h || g[1] >= h[1] - .05)) { h = g; end = js; } else if (!g && (this.vocab().has(a) || this.vocab().has(this.last(a)))) return w; }
      if (!h || i === all.length - 1 && i > 0 && VERB.test(c) && h[1] < .9) return w; (h[1] >= .84 ? sure : maybe).push([js && end ? a : c, h[0]]); if (h[1] < .84) return w; return h[0] + josa(h[0], end) + m[2]; }).join(' ');
    return { text: t, sure, maybe };
  }

  /* 검색: 단어 겹침 + 신경망 */
  search(q) {
    if (!this.items.length) return [];
    if (!this.vecs) this.vecs = this.items.map(it => this.net.vec(it.text));
    const c = this.words(this.content(q).join(' ') || q), v = this.net.vec(q), nq = this.words(q).join('');
    return this.items.map((it, i) => {
      let cov = this.cover(c, it.toks);
      if (it.k === 'qa') cov = Math.min(cov, this.cover(this.words(this.content(it.text).join(' ') || it.text), this.words(q)) + .1);
      for (const a of it.asks.concat(it.k === 'qa' ? [it.text] : [])) { const w = this.words(a); if (w.join('') === nq) cov = 1.5; else { const x = this.words(this.content(a).join(' ')); if (x.length && c.length) cov = Math.max(cov, Math.min(this.cover(c, x), this.cover(x, c))); } }
      const n = dot(v, this.vecs[i]); return { it, cov, n, s: cov * .65 + Math.max(0, n) * .35 };
    }).sort((a, b) => b.s - a.s);
  }
  chain(s) {                                          // s → 포유류 → 동물 … 로 이어지는 길
    const out = [{ key: this.key(s), path: [] }], seen = new Set([out[0].key]);
    for (let i = 0; i < out.length && out.length < 60 && !(i && /(이름|별명|제목|별칭|색깔?|취미|꿈|뜻)$/.test(s)); i++) for (const it of this.byKey.get(out[i].key) || []) if (it.f.cop && !it.f.neg)
      for (const v of it.f.vals) { const ks = [this.key(v)]; if (v.includes(' ')) ks.push(this.key(v.split(' ').pop())); for (const k of ks) if (!seen.has(k)) { seen.add(k); out.push({ key: k, path: [...out[i].path, it] }); } }
    return out;
  }
  about(k) { return this.byKey.get(k) || []; }
  predMatch(q, p) {
    const pre = x => this.words(x.replace(/수 (있|없)\S*/g, '').replace(/(^|\s)(안|못)\s/g, ' ')).filter(w => !/^(않|못하|못한|못해|아니)/.test(w));
    const a = pre(q), b = pre(p); if (!a.length || !b.length) return false;
    const lw = x => bare(x).replace(/ (않|못하|못한|못해)\S*$/, '').split(' ').pop(); if (this.conj && a.length === 1 && (b.length === 1 || /^(아주|매우|정말|무척) \S+$/.test(bare(p))) && this.conj(lw(p), lw(q))) return true;
    return a.every((w, i) => b.some((x, j) => simWord(w, x) > (i === a.length - 1 && j === b.length - 1 ? .38 : .66)));
  }
  reply(text, used, o) { if (o?.list && /[가-힣]$/.test(text)) text += '.'; return Object.assign({ type: 'answer', text, used: [...new Set(used.map(u => u.id))], steps: used.length > 1 ? used.map(u => speak(u.text)) : [] }, o); }
  say(it) { return it.k === 'qa' ? it.a : speak(it.text); }

  ask(raw) {
    const q = clean(raw).replace(/^티코야,?\s+/, ''), b = bare(q), found = this.search(q);
    if (found[0]?.cov >= 1.4) return this.reply(this.say(found[0].it), [found[0].it]);
    const ws = b.split(' '), wh = ws.some(w => WH.test(w)) || /(알려|말해|설명해|가르쳐)/.test(b) || /에 대해(서)?$/.test(b);
    // "포유류는 뭐가 있어?"
    const ex = b.match(/^(.+?)(에는|에|은|는|이|가|의)?\s(뭐가|뭐뭐|어떤 게|어떤 것이|누가|종류)(가|는)?\s?(있|뭐)/);
    if (ex) { const k = this.key(ex[1]), hit = this.items.filter(it => it.f?.cop && !it.f.neg && it.f.vals.some(v => this.key(v) === k || this.key(v.split(' ').pop()) === k)); if (hit.length) return this.reply(`내가 배운 건 ${[...new Set(hit.map(h => h.f.s))].join(', ')}!`, hit, { steps: [], list: true }); }
    const f = parse(b);
    if (!wh && f) {                                   // 예/아니요
      const ch = this.chain(f.s);
      for (const n of ch) {
        if (f.cop && n.path.length && f.vals.some(v => this.key(v) === n.key)) return this.reply((f.neg ? '아니, ' : '응! ') + speak(cop1(f)), n.path);
        for (const it of this.about(n.key)) {
          const hit = f.cop && it.f.cop ? it.f.neg && f.vals.some(v => it.f.vals.some(x => this.key(x) === this.key(v))) : !f.cop || !it.f.cop ? this.predMatch(f.p, it.f.p) : false;
          if (hit) { const yes = it.f.neg === f.neg; return this.reply((yes ? '응! ' : '아니, ') + speak(n.path.length ? join(f.s, it.f.p) : it.text), [...n.path, it]); }
        }
      }
      // 하나뿐인 답: "한국의 수도는 부산이야?" → 서울 / 반대말: "얼음은 뜨거워?" → 차갑다
      if (f.cop && !f.neg && /의 |가장 /.test(f.s)) { const it = this.about(ch[0].key).find(i => i.f.cop && !i.f.neg); if (it) return this.reply('아니, ' + speak(it.text), [it]); }
      if (!f.cop && !f.neg && this.conj) { const q0 = bare(f.p).split(' ').pop(), op = ANT.flatMap(([x, y]) => this.conj(x, q0) ? [y] : this.conj(y, q0) ? [x] : []); if (op.length) for (const n of ch) for (const it of this.about(n.key)) if (!it.f.cop && !it.f.neg && it.f.p.split(' ').length === f.p.split(' ').length && op.some(o => this.conj(o, it.f.p.split(' ').pop()))) return this.reply('아니, ' + speak(n.path.length ? join(f.s, it.f.p) : it.text), [...n.path, it]); }
      // 함께 될 수 없는 갈래: 물고기라고 배웠으면 포유류는 아니다
      if (f.cop && !f.neg) for (const G of APART) { const g = G.map(x => this.key(x)), a = g.findIndex(x => f.vals.some(v => this.key(v) === x)); if (a < 0) continue; const n = ch.find((n, i) => i && g.includes(n.key)); if (n && n.key !== g[a] && !ch.some(c => c.key === g[a])) return this.reply(`아니, ${speak(join(f.s, cop(G[g.indexOf(n.key)])))}`, n.path); }
      const kn = this.about(this.key(f.s));
      return { type: 'unknown', text: kn.length ? `그건 아직 안 배웠어. 내가 아는 건 이거야: ${kn.slice(0, 2).map(x => speak(x.text)).join(', ')}.` : '그건 아직 안 배웠어.', q, used: kn.slice(0, 3).map(x => x.id) };
    }
    // 무엇/누구/어디 질문: 주제어로 바로 찾기
    const rest = this.content(b.replace(/(에|에게) (대해|관해)(서)?/, '')).join(' ');
    const subj = f && wh ? f.s : rest.replace(/(은|는|이|가)$/, m => { const r = rest.slice(0, -1); return split(rest.split(' ').pop())[1] ? '' : m; });
    if (subj) {
      const kn = this.about(this.key(subj)), p = f && wh ? this.content(f.p).join(' ') : '';
      const extra = p && /[가-힣a-z0-9]/i.test(p);
      const kq = kn.filter(k => fitsWh(b, k.text)); if (kn.length && !extra && !kq.length) return { type: 'unknown', text: `그건 아직 안 배웠어. 내가 아는 건 이거야: ${kn.slice(0, 2).map(x => speak(x.text)).join(', ')}.`, q, used: kn.slice(0, 3).map(x => x.id) };
      if (kn.length && !extra) { const kn = kq, d = kn.filter(k => k.f.cop && !k.f.neg), l = [...d, ...kn.filter(k => !d.includes(k))].slice(0, /다|전부|모두/.test(b) ? 8 : 3); return this.reply([...new Set(l.map(x => speak(x.text)))].join('. ') + '.', l, { steps: [] }); }
      if (extra) for (const n of this.chain(subj)) for (const it of this.about(n.key)) if (this.predMatch(p, it.f.p) && fitsWh(b, it.text)) return this.reply(speak(n.path.length ? join(subj, it.f.p) : it.text), [...n.path, it]);
    }
    const [t, u] = found; const ent = f && f.s.includes('의 ') ? f.s.split('의 ')[0] : null;
    if (t && fitsWh(b, t.it.k === 'qa' ? t.it.a : t.it.text) && (!ent || t.it.k === 'qa' || t.it.text.includes(ent)) && (!f || !wh || /누가|누구/.test(b) || !t.it.key || !this.byKey.has(this.key(f.s)) || t.cov >= .8 || this.chain(f.s).some(n => n.key === t.it.key)) && (t.cov >= .62 || t.cov >= .4 && t.n > .82 && (!u || t.n - u.n > .12))) return this.reply(this.say(t.it), [t.it], { q, soft: t.cov < .8 });
    const g = found.filter(x => x.cov >= .34 || x.n > .6 && x.cov >= .2).filter(x => !ent || x.it.text.includes(ent)).slice(0, 2);
    return { type: 'unknown', text: g.length ? '그건 아직 확실히 못 배웠어. 혹시 이거야?' : '그건 아직 안 배웠어. 가르쳐 줄래?', q, guess: g.map(x => ({ id: x.it.id, text: x.it.k === 'qa' ? x.it.text + ' → ' + x.it.a : speak(x.it.text) })), used: g.map(x => x.it.id) };
  }

  /* 가르치는 말 알아듣기 */
  readTeach(raw) {
    const t = bare(raw); let m;
    if (m = t.match(/^(.+?)(?:이라고|라고) (?:물으면|물어보면|하면|말하면)\s+(.+?)(?:이라고|라고)?\s*(?:대답해|답해|말해|해)(?:\s?줘)?$/)) return { k: 'qa', q: bare(m[1]), a: clean(m[2]) };
    if (m = t.match(/^(?:질문|문|Q)\s*[:：]\s*(.+?)\s*(?:\/|\||,|\s)\s*(?:답|대답|A)\s*[:：]\s*(.+)$/i)) return { k: 'qa', q: bare(m[1]), a: clean(m[2]) };
    if (m = clean(raw).match(/^(.+?)\s*(?:\||\t|→|=>|\?\s*=)\s*(.+)$/)) return { k: 'qa', q: bare(m[1]), a: clean(m[2]) };
    if (m = t.match(/^(\S+)\s*=\s*(\S+)$/)) return { k: 'alias', a: m[1], b: m[2] };
    if (m = t.match(/^(\S+?)(?:은|는|이랑|랑|이|가|하고|와|과)\s(\S+?)(?:이랑|랑|하고|와|과)?\s(?:같은 말|같은 뜻|똑같은 말)(?:이야|이다|입니다|이에요)?$/)) return { k: 'alias', a: m[1], b: m[2] };
    const f = parse(t); return f ? { k: 'fact', text: t, f } : null;
  }
  same(r) { return this.items.find(it => !it.doc && r.k === it.k && (r.k === 'qa' ? this.words(r.q).join() === this.words(it.text).join() && r.a === it.a : this.words(r.text).join() === this.words(it.text).join())); }
  conflict(r) {
    if (r.k === 'qa') return this.items.find(it => it.k === 'qa' && this.words(it.text).join() === this.words(r.q).join() && it.a !== r.a);
    if (r.k !== 'fact') return null; const f = parse(r.text); if (!f) return null; const k = this.key(f.s);
    const kn = this.about(k).filter(i => !i.doc);
    return kn.find(it => f.cop && it.f.cop && f.neg !== it.f.neg && f.vals.some(v => it.f.vals.some(x => this.key(x) === this.key(v))))
      || (f.cop && !f.neg && /\s/.test(f.s) ? kn.find(it => it.f.cop && !it.f.neg && !f.vals.some(v => it.f.vals.some(x => this.key(x) === this.key(v)))) : null) || null;
  }
  readBulk(text) {
    const out = [];
    for (let line of String(text).split(/\r?\n/)) { line = clean(line.replace(/\t/g, ' | ').replace(/^\s*[-•*·]\s*/, '')); if (!line) continue;
      const r = this.readTeach(line); if (r && r.k !== 'fact') { out.push(r); continue; }
      for (const s of line.split(/(?<=[^0-9\s][.!。])\s+/)) { const b = bare(s); if (b.length > 1) out.push({ k: 'fact', text: b.slice(0, 300) }); } }
    return out.slice(0, 500);
  }

  /* 학습 */
  variant(it, hard) {                                 // 지식 하나를 여러 말투의 질문으로 흐트러뜨리기
    const r = this.r;
    if (it.asks.length && r() < .4) return it.asks[r() * it.asks.length | 0];
    const f = it.f, forms = f ? [f.s, f.s + (tail(f.s) ? '이' : '가') + ' 뭐야', f.s + ' 알려줘', f.s + (tail(f.s) ? '은' : '는') + ' 어때', f.p] : [it.text];
    let t = r() < .45 ? forms[r() * forms.length | 0] : it.text, ws = t.split(' ');
    if (ws.length > 2) ws = ws.filter(() => r() > (hard ? .3 : .22)); if (!ws.length) ws = t.split(' ');
    if (r() < .3) ws.reverse();
    if (hard && r() < .5) { const i = r() * ws.length | 0; if (ws[i].length > 2) { const c = 1 + r() * (ws[i].length - 1) | 0; ws[i] = ws[i].slice(0, c) + ws[i].slice(c + 1); } }
    return ws.join(' ');
  }
  train(steps) {
    const n = this.items.length; if (n < 2) return null; let L = 0;
    for (let s = 0; s < steps; s++) { const pick = new Set(), used = new Set(), m = Math.min(16, n); let g = 0; while (pick.size < m && g++ < 80) { const it = this.focus?.length && this.r() < .4 ? this.focus[this.r() * this.focus.length | 0] : this.items[this.r() * n | 0], k = it.key || it.id; if (!used.has(k)) { used.add(k); pick.add(it); } }
      L += this.net.step([...pick].map(it => [this.variant(it), it.text])); }
    this.vecs = null; L /= steps; this.loss.push(L); if (this.loss.length > 60) this.loss.shift(); return L;
  }
  exam() {                                            // 처음 보는 말투로 묻고 맞힌 비율
    const n = this.items.length; if (n < 2) return this.score = null; const V = this.items.map(it => this.net.vec(it.text)); let ok = 0, all = 0;
    for (let i = 0; i < Math.min(120, n * 6); i++) { const it = this.items[i % n], v = this.net.vec(this.variant(it, true)); let b = 0, bs = -9; V.forEach((w, j) => { const s = dot(v, w); if (s > bs) bs = s, b = j; }); all++; if (this.items[b] === it || it.key && this.items[b].key === it.key) ok++; }
    return this.score = Math.round(100 * ok / all);
  }
  map() {                                             // 신경망이 느끼는 거리 → 2차원 (주성분)
    const V = this.items.map(it => Array.from(this.net.vec(it.text))), n = V.length; if (!n) return [];
    const mu = Array(D).fill(0); V.forEach(v => v.forEach((x, k) => mu[k] += x / n)); V.forEach(v => v.forEach((_, k) => v[k] -= mu[k]));
    const ax = []; for (let a = 0; a < 2; a++) { let w = Array.from({ length: D }, (_, k) => Math.sin(k * (a + 1.3) + 1)); for (let t = 0; t < 25; t++) { const z = Array(D).fill(0); for (const v of V) { const s = dot(v, w); for (let k = 0; k < D; k++) z[k] += s * v[k]; } if (a) { const s = dot(z, ax[0]); for (let k = 0; k < D; k++) z[k] -= s * ax[0][k]; } const l = Math.hypot(...z) || 1; w = z.map(x => x / l); } ax.push(w); }
    const P = V.map(v => [dot(v, ax[0]), dot(v, ax[1])]), m = [0, 1].map(d => Math.max(1e-6, ...P.map(p => Math.abs(p[d]))));
    return P.map((p, i) => ({ id: this.items[i].id, x: p[0] / m[0], y: p[1] / m[1], key: this.items[i].key || this.items[i].id }));
  }
}
const cop1 = f => join(f.s, f.neg ? f.p : f.p.replace(/(이에요|예요|입니다|인가|이니|니|이냐|냐)$/, '') === f.p ? f.p : cop(f.vals[f.vals.length - 1] || f.p));
const join = (s, p) => `${s}${tail(s) ? '은' : '는'} ${p}`;

const BASE = typeof module === 'object' ? require('./base') : root.TicoBase;
const SEEDS = ['고래는 포유류야', '포유류는 동물이야', '포유류는 새끼를 낳는다', '고래는 바다에 산다', '펭귄은 새야', '새는 날개가 있다', '펭귄은 날지 못한다', '대한민국의 수도는 서울이야', '프랑스의 수도는 파리야', '세종대왕은 한글을 만들었다'].map((text, i) => ({ id: 'seed' + i, k: 'fact', text, seed: 1, t: i })).concat(`고양이는 포유류야|고양이는 생선을 좋아한다|강아지는 포유류야|강아지는 냄새를 잘 맡는다|토끼는 포유류야|토끼는 풀을 먹는다|토끼는 귀가 길다|호랑이는 포유류야|호랑이는 줄무늬가 있다|코끼리는 포유류야|코끼리는 코가 길다|코끼리는 몸집이 크다|상어는 물고기야|상어는 이빨이 날카롭다|문어는 다리가 여덟 개야|개구리는 양서류야|나비는 곤충이야|나비는 날개가 있다|벌은 곤충이야|벌은 꿀을 모은다|거미는 곤충이 아니야|거미는 다리가 여덟 개야|거북이는 파충류야|거북이는 천천히 걷는다|식물은 햇빛을 좋아한다|장미는 꽃이야|장미는 가시가 있다|꽃은 식물이야|나무는 식물이야|소나무는 나무야|태양은 별이야|태양은 뜨겁다|지구는 행성이야|지구는 태양을 돈다|달은 지구를 돈다|화성은 행성이야|화성은 색이 붉다|목성은 행성이야|목성은 아주 크다|토성은 행성이야|토성은 고리가 있다|석영은 광물이야|석영의 굳기는 7이야|자수정은 석영이야|자수정은 보라색이야|금은 금속이야|금은 노랗다|철은 금속이야|철은 자석에 붙는다|다이아몬드는 광물이야|다이아몬드는 아주 단단하다|황철석은 광물이야|황철석은 금처럼 생겼다|물은 0도에서 언다|물은 100도에서 끓는다|얼음은 차갑다|김치는 한국 음식이야|김치는 맵다|초콜릿은 달다|비행기는 하늘을 난다|이순신은 거북선을 만들었다|일본의 수도는 도쿄야|미국의 수도는 워싱턴이야|영국의 수도는 런던이야`.split('|').map((text, i) => ({ id: 'base' + i, k: 'fact', text, seed: 1, t: 20 + i }))).concat({ id: 'seedA', k: 'alias', a: '한국', b: '대한민국', seed: 1, t: 11 });
{ const have = new Set(SEEDS.map(s => s.text)), L = BASE.make(tail).filter(t => !have.has(t)); SEEDS.unshift(...L.map((text, i) => ({ id: 'k' + hash(text).toString(36), k: 'fact', text, seed: 1, t: i - 5000 })), ...BASE.ALIAS.map(([a, b], i) => ({ id: 'ka' + i, k: 'alias', a, b, seed: 1, t: i - 6000 }))); }
const out = { Tico, SEEDS, clean, bare, parse, fitsWh, isMod, isQuestion, speak, hash, PARAMS: F * D, tail, split, simWord };
if (typeof module === 'object') module.exports = out; else root.TicoBrain = out;
})(globalThis);
