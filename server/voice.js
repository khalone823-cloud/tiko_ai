/* 티코의 말하기: 직접 학습시킨 작은 생성 모델(글자 단위 트랜스포머 + 베껴 쓰기)로 문장을 한 글자씩 짓는다.
   무엇을 말할지(사실)는 brain.js가 고르고, 어떻게 말할지는 여기서 짓는다. 지은 문장이 사실과 어긋나면 버리고 다시 짓는다. */
(function (root) {
'use strict';
const B = typeof module === 'object' ? require('./brain') : root.TicoBrain, { bare, clean, parse, split, simWord, tail, speak, isQuestion } = B;
const nap = () => new Promise(r => typeof setImmediate === 'function' ? setImmediate(r) : setTimeout(r));

const sent = s => (s.match(/[^.!?]+[.!?]*/g) || []).map(x => x.replace(/[.!?~]/g, '').trim()).filter(Boolean);                 // 문장으로 나누기
const slot = u => new RegExp('^' + bare(u).replace(/\{.*?\}/g, '\u0001').replace(/[()*+?.]/g, '').replace(/\u0001/g, '(\\S+(?: \\S+)?)') + '$');   // "{n} 좋아해" → 빈칸 있는 틀
const near = (a, b) => { const g = s => { s = s.replace(/\s/g, ''); const o = new Set([s[0], s[s.length - 1] + '$']); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; }, x = g(a), y = g(b); let n = 0; for (const k of x) if (y.has(k)) n++; return n / (x.size + y.size - n); };
const SELF = '온다 큰다 크다 빠진다 는다 늘었다 끝난다 죽는다 흔들린다 고장난다 떨어진다 망가진다 부서진다 생긴다 우는다 웃는다 없어진다 나온다 터진다 쏟아진다 변한다 아프다 저리다'.split(' ');          // '~를'이 어울리지 않는 말
class Voice {
  constructor(d) {                                    // d: train/export.py가 만든 파일
    const bin = typeof Buffer === 'function' ? Buffer.from(d.data, 'base64') : Uint8Array.from(atob(d.data), c => c.charCodeAt(0)), raw = new Int8Array(bin.buffer, bin.byteOffset, bin.length);
    this.p = {}; let o = 0; for (const [name, r, c, sc] of d.shape) { const a = new Float32Array(r * c); for (let i = 0; i < r; i++) for (let k = 0; k < c; k++) a[i * c + k] = raw[o++] * sc[i]; this.p[name] = a; }
    Object.assign(this, { D: d.D, H: d.H, FF: d.FF, NE: d.NE, ND: d.ND, HB: d.HB, chars: d.chars, words: Object.fromEntries(Object.entries(d.words).map(([k, v]) => [k, new Set(v)])), chat: d.chat, scene: d.scene, fu: d.fu, intent: d.intent.map(([us, rs]) => ({ fix: us.filter(u => !u.includes('{')).map(bare), pat: us.filter(u => /\{.*?\}.*[가-힣]/.test(u) && !/^(그냥|음) /.test(u) && u !== '{n}{n}').map(slot), any: us.includes('{n}'), rs: new Set(rs.flatMap(sent).filter(x => !x.includes('{'))), rp: rs.flatMap(sent).filter(x => x.includes('{')).map(slot) })) }); this.id = new Map(d.chars.map((c, i) => [c, i]));
    this.out = new Float32Array(d.chars.length * this.D); d.chars.forEach((c, i) => { if (i) this.emb(this.feat(c, i), this.out, i * this.D); });
  }
  feat(c, own = this.id.get(c) || 0) { const n = c.length === 1 ? c.charCodeAt(0) - 0xac00 : -1; if (n >= 0 && n < 11172) return [own, (n / 588 | 0) + 1, (n % 588 / 28 | 0) + 1, n % 28 + 1]; return [own || this.chars.length + c.codePointAt(0) % this.HB, 0, 0, 0]; }
  emb(f, to, at) { const D = this.D, P = this.p; [P.own, P.cho, P.jung, P.jong].forEach((t, n) => { if (f[n]) for (let k = 0, b = f[n] * D; k < D; k++) to[at + k] += t[b + k]; }); }
  mul(x, at, W, n, m, to, o, add) { if (!add) to.fill(0, o, o + m); for (let i = 0; i < n; i++) { const v = x[at + i]; if (v === 0) continue; for (let k = 0, b = i * m; k < m; k++) to[o + k] += v * W[b + k]; } }
  norm(x, at, g, to, o) { const D = this.D; let s = 0; for (let k = 0; k < D; k++) s += x[at + k] ** 2; s = 1 / Math.sqrt(s / D + 1e-6); for (let k = 0; k < D; k++) to[o + k] = x[at + k] * g[k] * s; }
  att(q, K, V, n, W, to, o) {                         // 한 자리의 질문 q가 n개 자리를 살펴본다
    const D = this.D, H = this.H, h = D / H, r = new Float32Array(D), a = new Float32Array(n);
    for (let e = 0; e < H; e++) { const b = e * h; let mx = -1e9, z = 0; for (let j = 0; j < n; j++) { let s = 0; for (let k = 0; k < h; k++) s += q[b + k] * K[j * D + b + k]; a[j] = s / Math.sqrt(h); if (a[j] > mx) mx = a[j]; }
      for (let j = 0; j < n; j++) z += a[j] = Math.exp(a[j] - mx); for (let j = 0; j < n; j++) { const w = a[j] / z; if (w > 1e-5) for (let k = 0; k < h; k++) r[b + k] += w * V[j * D + b + k]; } }
    this.mul(r, 0, W, D, D, to, o, true);
  }
  ff(x, at, l) { const h = new Float32Array(this.FF), t = new Float32Array(this.D), P = this.p; this.norm(x, at, P[l + 'n2'], t, 0); this.mul(t, 0, P[l + 'f.a'], this.D, this.FF, h, 0); for (let i = 0; i < this.FF; i++) h[i] = Math.max(0, h[i] + P[l + 'f.c'][i]); this.mul(h, 0, P[l + 'f.b'], this.FF, this.D, x, at, true); }
  async encode(mode, text) {
    const D = this.D, P = this.p, s = [null, ...text], n = s.length, e = new Float32Array(n * D), x = new Float32Array(n * D), T = Float32Array; let seg = 0;
    s.forEach((c, i) => { this.emb(c === null ? [this.id.get(mode), 0, 0, 0] : this.feat(c), e, i * D); });
    for (let i = 0; i < n; i++) { if (s[i] === '|') seg = Math.min(7, seg + 1); for (let k = 0; k < D; k++) x[i * D + k] = e[i * D + k] + P.px[i * D + k] + P.seg[seg * D + k]; for (const [w, d] of [['cx1', -1], ['cx2', -2], ['cx3', 1]]) if (i + d >= 0 && i + d < n) this.mul(e, (i + d) * D, P[w], D, D, x, i * D, true); }
    for (let l = 0; l < this.NE; l++) {
      const N = `enc${l}.`, z = new T(D), Q = new T(n * D), K = new T(n * D), V = new T(n * D); for (let i = 0; i < n; i++) { this.norm(x, i * D, P[N + 'n1'], z, 0); this.mul(z, 0, P[N + 's.q'], D, D, Q, i * D); this.mul(z, 0, P[N + 's.k'], D, D, K, i * D); this.mul(z, 0, P[N + 's.v'], D, D, V, i * D); }
      await nap(); for (let i = 0; i < n; i++) { this.att(Q.subarray(i * D, i * D + D), K, V, n, P[N + 's.o'], x, i * D); this.ff(x, i * D, N); } await nap();
    }
    const E = new T(n * D), C = new T(n * D), xs = []; for (let i = 0; i < n; i++) { this.norm(x, i * D, P.ne, E, i * D); this.mul(E, i * D, P.ck, D, D, C, i * D); }
    for (let l = 0; l < this.ND; l++) { const K = new T(n * D), V = new T(n * D); for (let i = 0; i < n; i++) { this.mul(E, i * D, P[`dec${l}.x.k`], D, D, K, i * D); this.mul(E, i * D, P[`dec${l}.x.v`], D, D, V, i * D); } xs.push([K, V]); }
    return { n, s, C, xs };
  }
  async decode(m, temp, rnd) {
    const D = this.D, P = this.p, T = Float32Array, L = 126, kv = m.xs.map(() => [new T(L * D), new T(L * D)]), es = [], nv = this.chars.length; let out = '', prev = null;
    for (let t = 0; t < L; t++) {
      const e = new T(D), y = new T(D), z = new T(D), q = new T(D); this.emb(prev === null ? [1, 0, 0, 0] : this.feat(prev), e, 0); es.push(e);
      for (let k = 0; k < D; k++) y[k] = e[k] + P.py[t * D + k]; if (t > 0) this.mul(es[t - 1], 0, P.cy1, D, D, y, 0, true); if (t > 1) this.mul(es[t - 2], 0, P.cy2, D, D, y, 0, true);
      for (let l = 0; l < this.ND; l++) { const N = `dec${l}.`; this.norm(y, 0, P[N + 'n1'], z, 0); this.mul(z, 0, P[N + 's.k'], D, D, kv[l][0], t * D); this.mul(z, 0, P[N + 's.v'], D, D, kv[l][1], t * D); this.mul(z, 0, P[N + 's.q'], D, D, q, 0); this.att(q, kv[l][0], kv[l][1], t + 1, P[N + 's.o'], y, 0);
        this.norm(y, 0, P[N + 'n3'], z, 0); this.mul(z, 0, P[N + 'x.q'], D, D, q, 0); this.att(q, m.xs[l][0], m.xs[l][1], m.n, P[N + 'x.o'], y, 0); this.ff(y, 0, N); }
      this.norm(y, 0, P.nd, z, 0); let g = P.gb[0]; for (let k = 0; k < D; k++) g += z[k] * P.gate[k]; g = 1 / (1 + Math.exp(-g));
      const pr = new Map(), soft = (a, w, f) => { let mx = -1e9, s = 0; for (const v of a) if (v > mx) mx = v; for (let i = 0; i < a.length; i++) s += a[i] = Math.exp(a[i] - mx); for (let i = 0; i < a.length; i++) { const v = w * a[i] / s; if (v > 1e-4) { const c = f(i); if (c !== null) pr.set(c, (pr.get(c) || 0) + v); } } };
      const lg = new T(nv); for (let i = 0; i < nv; i++) { let s = P.bias[i]; for (let k = 0, b = i * D; k < D; k++) s += z[k] * this.out[b + k]; lg[i] = s; } soft(lg, g, i => i === 2 ? '' : i < 12 ? null : this.chars[i]);
      this.mul(z, 0, P.cq, D, D, q, 0); const cp = new T(m.n); for (let i = 0; i < m.n; i++) { let s = 0; for (let k = 0; k < D; k++) s += q[k] * m.C[i * D + k]; cp[i] = s / Math.sqrt(D); } soft(cp, 1 - g, i => m.s[i] === null || m.s[i] === '|' ? null : m.s[i]);
      let c = [...pr].sort((a, b) => b[1] - a[1]), s = 0; const keep = []; for (const x of c) { keep.push([x[0], x[1] ** (1 / temp)]); s += x[1]; if (s > .93) break; }
      let r = rnd() * keep.reduce((a, x) => a + x[1], 0); c = keep[0][0]; for (const x of keep) if ((r -= x[1]) <= 0) { c = x[0]; break; }
      if (c === '') return out; out += c; prev = c; if (t % 3 === 2) await nap();
    }
    return null;                                      // 끝맺지 못한 문장
  }

  /* ---- 지은 문장 검사: 배운 적 없는 말이나 뒤집힌 말이면 버린다 ---- */
  check(mode, x, y) {
    if (!y || y.length < 2 || /\s{2}|\s[.,!?]|네가 배운|다아(?=[\s.,!?]|$)/.test(y)) return false; const strip = w => w.replace(/[.,?!~'"…]/g, ''), seg = x.split('|'), facts = mode === 'L' ? seg : seg.slice(1), lex = this.words[mode], F = facts.map(s => { const f = parse(s); if (!f) return null; const pw = f.p.split(' ').map(strip); let v = pw[pw.length - 1]; if (/^(못|않|아니|아닙)/.test(v) && pw.length > 1) v = pw[pw.length - 2]; return { s: f.s, p: f.p, vals: f.vals, cop: f.cop, v }; }).filter(Boolean);
    const src = seg.flatMap(s => bare(s).split(' ')).map(strip).filter(Boolean), nouns = new Set(src.flatMap(w => [w, split(w)[0]])); F.forEach(f => f.vals.forEach(v => v.split(' ').forEach(w => nouns.add(w)))); nouns.delete('');
    const verbs = mode === 'C' ? [...src, this.topic(seg[0]).v] : [...F.filter(f => !f.cop).map(f => f.v), ...(/(이야|야|뭐|뭐야)\??$/.test(seg[0]) ? [] : [strip(bare(seg[0]).split(' ').pop())])], NE = /^(이|가|은|는|을|를|의|도|와|과|랑|이랑|로|으로|에|에서|야|이야|이지|지|이래|래|이고|고|인데|이니까|니까|이라서|라서|이라고|라고|이구나|구나|이었구나|였구나|이라니|라니|이거든|거든|면|이면|이기도|기도|처럼|보다|이겠네|겠네|이|만|들|까지|이라는|라는|이었어|였어|한테|에게|에는|에서는|에게는|이나|나|이는|이가|이의|이도|이랑은)?$/;
    const exact = w => nouns.has(w) || nouns.has(split(w)[0]) || [...nouns].some(n => w.startsWith(n) && NE.test(w.slice(n.length)));
    const ws = y.split(' ').map(strip).filter(Boolean); if (!ws.every(w => lex.has(w) || exact(w) || verbs.some(v => conj(v, w)))) return false;
    for (let i = 1; i < ws.length; i++) { const [a, j] = split(ws[i - 1]); if (ws[i] === ws[i - 1] || i > 2 && ws[i] === ws[i - 2] && ws[i - 1] === ws[i - 3]) return false; if (/^(은|는|이|가)$/.test(j) && nouns.has(a) && ws[i].startsWith(a) && /^(이|야|라|니|고|인|래|은|는|가|랑|도)/.test(ws[i].slice(a.length))) return false; }
    if (/\d/.test(y) && y.match(/\d+/g).some(d => !x.includes(d))) return false;
    const sens = y.split(/[.!?]+/).map(s => s.trim().split(' ').map(strip).filter(w => w && !lex.has(w)).map(w => split(w)[0].slice(0, 2)).join(' ')).filter(s => s.includes(' ')); if (mode !== 'C' && mode !== 'Y' && new Set(sens).size < sens.length) return false;
    if (F.length && !/[CS]/.test(mode) && y.length > 45 + facts.join(' ').length * 1.3) return false;
    if (mode !== 'S') { const seen = new Map(), all = facts.join(' '); for (let i = 1; i < ws.length; i++) { const k = ws[i - 1] + ' ' + ws[i], n = (seen.get(k) || 0) + 1; seen.set(k, n); if (n > 1 && !(lex.has(ws[i - 1]) && lex.has(ws[i])) && (F.length < 2 || n > Math.max(1, all.split(k).length - 1))) return false; } } if (F.some(f => f.cop && f.vals.some(v => y.includes(v + '는 거') || y.includes(v + '은 거')))) return false;
    // 재료를 갈래로 착각한 말: "개구리는 올챙이고" / 같은 갈래를 두 번: "양서류고, 게다가 양서류야"
    if (/[DLWM]/.test(mode)) { const last = s => s.split(' ').pop(), vw = new Set(F.flatMap(f => f.cop ? f.vals.map(last) : [])), sj = new Set(F.map(f => last(f.s))); for (const w of ws) if (!lex.has(w) && !src.includes(w) && !verbs.some(v => conj(v, w))) for (const n of nouns) if (n.length > 1 && !vw.has(n) && w.startsWith(n) && /^(이야|야|이고|고|인데|이래|래|이지|지|이거든|거든|이라|라|이구나|구나|이네|네)/.test(w.slice(n.length)) && ![...vw].some(v => v.length > 1 && w.startsWith(v))) return false; if (mode === 'D') for (const v of vw) if (v.length > 1 && ![...sj].some(s => s.includes(v)) && F.filter(f => f.p.includes(v)).length < y.split(v).length - 1) return false; }
    // 어미가 떨어져 나간 말: "빨아들이"
    const cut = v => { const m = v.match(/^(.*)([가-힣])다$/), c = m && m[2].charCodeAt(0) - 0xac00; return m && c % 28 === 4 && [8, 13, 18, 20].includes(c % 588 / 28 | 0) ? m[1] + String.fromCharCode(0xac00 + c - 4) : null; }; if (F.some(f => !f.cop && ws.includes(cut(f.v)))) return false;
    if (mode === 'C') return this.fits(x, y); if (mode === 'U') return /모르|몰라|안 배|못 배|처음|아직|여기까지|까진/.test(y);
    // 주어가 바뀌지 않았는지: "고래는 날지 못해"처럼 남의 특징을 붙이면 버린다
    if (mode !== 'Y') { const S = new Set(F.map(f => f.s)); if (S.size > 1) { let cur = F[0].s; const last = s => s.split(' ').pop(); for (const w of ws) { const [a, j] = split(w); const hit = [...S].find(s => last(s) === a && /^(은|는|이|가|도)$/.test(j) || last(s) === w && mode === 'M'); if (hit) { cur = hit; continue; } const at = F.filter(f => !f.cop && f.p.includes(' ') && split(f.p.split(' ')[0])[0] === a); if (at.length && !at.some(f => f.s === cur)) return false; const mv = F.filter(f => !f.cop && conj(f.v, w)); if (mv.length && !lex.has(w) && !mv.some(f => f.s === cur)) return false; const mc = F.filter(f => f.cop && f.vals.some(v => w.startsWith(last(v)))); if (mc.length && !mc.some(f => f.s === cur)) return false; } } }
    // 긴 주어를 잘라 먹거나 '의'를 멋대로 붙이면 버린다: "가장의 높은 산은"
    if (/[DYN]/.test(mode)) { for (const w of ws) if (w.length > 1 && w.endsWith('의') && !src.includes(w) && !src.includes(w.slice(0, -1) + '은') && !src.includes(w.slice(0, -1) + '는')) return false; for (const f of F) { const sw = f.s.split(' '); if (sw.length > 1 && sw.some(w => y.includes(w)) && !sw.every(w => y.includes(split(w)[0]))) return false; } }
    const neg = s => (s.replace(/배운 거 까먹지 않았어|잊지 않을게|멋지지 않아|울지 않고|^\s*(아니야?|아닐걸|그건 아니야)[?,.! ]+/g, '').match(/아니|아닙|않|못|없/g) || []).length, nf = facts.reduce((n, s) => n + (neg(s) > 0), 0), ny = neg(y); if (!nf && ny || nf && !ny && mode !== 'W' && mode !== 'S' && !(mode === 'D' && facts.length > 1 && !neg(facts[0]))) return false;
    if (mode === 'Y' && /^아니/.test(y) || mode === 'N' && !/^(아니|아닐|그건 아)/.test(y)) return false;
    const said = f => f.cop && f.vals.length ? f.vals.some(v => y.includes(v) || y.includes(v.replace(/이$/, ''))) : ws.some(w => conj(f.v, w)); let n = 0; for (const f of F) if (said(f)) n++;
    for (const f of F) if (said(f) && !f.cop && neg(f.p) && !ny) return false;
    // 뜻을 뭉텅 잘라 먹지 않았는지: "새로 만들어 내는 인공지능" → "인공지능"
    if (mode === 'D') for (const f of F) if (said(f)) { const pw = f.p.split(' ').map(strip).filter(Boolean), has = w => y.includes(split(w)[0]) || y.includes(w.replace(/(이야|야|이다|다|이)$/, '')) || ws.some(z => conj(w, z)); if (pw.filter(has).length < pw.length * .65) return false; }
    if (mode === 'D') return n > 0 || F.length === 1 && bare(y).length < 24 && y.includes(F[0].s.split(' ').pop()) && /^(누가|뭐가|누구|\S+(은|는|이|가)? 누구의)/.test(seg[0]) || F.length === 1 && !F[0].cop && bare(y).length < 24 && y.includes(F[0].s.split(' ').pop()) && /(은|는|이|가) 뭐야/.test(seg[0]);
    return mode === 'W' || mode === 'S' ? n >= Math.ceil(F.length * .6) : mode === 'Y' ? n > 0 : n === F.length;
  }
  async write(mode, x, fallback, { tries = 7, temp = .9, rnd = Math.random, avoid } = {}) {
    if (mode === 'C') x = x.replace(/(^| )새 (?=[^\s|]+ [^\s|]+)/, '$1').replace(/(?<=\S) 죽겠(다|어)(?=$|[\s|~!.])/, '').replace(/재밌/g, '재미있').replace(/맛잇/g, '맛있'); if (x.length > 150) return fallback; const m = await this.encode(mode, x);
    for (let i = 0; i < tries; i++) { const y = await this.decode(m, Math.max(.3, temp - i * .12), rnd); if (y !== avoid && this.check(mode, x, y)) return y; }
    return fallback;
  }
trim(t) { t = bare(t).replace(/재밌/g, '재미있'); return t.replace(/^(티코야?|야|있잖아|근데),? +| +티코야?$/g, '').replace(/[ㅋㅎㅠㅜ~.!? ]+$/, '') || t; }
  /* 어떤 이야기인지 알아보기: 잡담이면 그 갈래, 일상 이야기면 [좋은 일·다친 일·먹은 일…] */
  topic(t) {
    t = this.trim(t); const short = t.replace(/^(진짜|너무|오늘|아|야|나|너는?|근데|있잖아,?) (?=\S)/, ''), it = this.intent.map(x => ({ x, s: Math.max(0, ...x.fix.map(c => Math.max(near(t, c), near(short, c))), x.pat.some(p => p.test(t)) ? .7 : 0) })).sort((a, b) => b.s - a.s), top = it[0].s;
    const ws = t.replace(/(고|기) (있는|있어|있다|있음|있네|있|싶|싫|귀찮).*$/, '').replace(/ (중|중이야|거야|거다)$/, '').split(' '), v0 = ws[ws.length - 1] || t, v1 = v0.replace(/(는데|은데|을래|래|네|음|는|다)$/, ''), v = (v1 !== v0 && v1 ? v1 : /[가-힣]지$/.test(v0) && tail(v0.slice(0, -1)) === 20 ? v0.slice(0, -1) : tail(v0) === 20 || /(고|기) (있|싶|싫|귀찮)/.test(t) ? v0 : v0.replace(/(?<=.)[어아]$/, m => tail(v0.slice(0, -1)) === 20 ? '' : m)) , vd = v + (/[어아해워와여져려켜]$/.test(v) && v.length > 1 ? '' : '다'), hit = this.scene.filter(([, , d]) => (conj(d, v) || conj(d, v0)) && (d.length > 2 || v.length <= d.length + 2)).map(([g, lit, d]) => { const L = lit ? lit.split(' ') : []; return { g, no: /(^| )(안|못)/.test(lit), n: L.every(l => ws.some(w => w === l || split(w)[0] === split(l)[0])) ? L.length : -1 }; }).filter(h => h.n >= 0), mx = Math.max(-1, ...hit.map(h => h.n));
    const G = new Set(hit.filter(h => h.n === mx).map(h => h.g)), F = []; if (/고 있|는 중/.test(t)) F.push('중'); if (/고 싶/.test(t)) F.push('바람'); if (/기 (싫|귀찮)/.test(t)) F.push('싫음'); if (/거야$|거다$|래$|내일|이따/.test(t)) F.push('앞날'); if (/(^| )(안|못) \S+$/.test(t)) F.push('안함');
    const sad = [...G].some(g => /짐|잃음|다침|지침|늦음|다툼|아픔남|나쁨/.test(g)), feel = sad ? [...G, ...F.filter(f => f !== '안함' || !hit.some(h => h.no))] : F.length ? F : [...G]; return { intent: top >= .5 ? it.filter(x => x.s >= Math.max(.5, top - .08)).map(x => x.x) : [], top, v: vd, any: !G.size && ws.length < 3 && this.intent.find(x => x.any), sad, feel: feel.length ? feel : ['모름'], known: G.size > 0 };
  }
  /* 상대의 말과 이어지는 대답인지: 되짚는 말이거나, 그 일에 어울리는 말이어야 한다 */
  fits(x, y) {
    const [t, fact] = x.split('|'), k = this.topic(t), ok = new Set([...k.feel, '모름'].flatMap(f => this.fu[f]).flatMap(sent)), S = sent(y); { const w = y.replace(/[.,!?]/g, '').split(' '); if (w.some((a, i) => /[을를]$/.test(a) && w[i + 1] && !t.includes(a) && SELF.some(d => conj(d, w[i + 1])))) return false; } ['더 얘기해 줘', '나한테도 들려줘'].forEach(z => ok.add(z)); let echo = 0;
    const said = s => (k.any && !k.intent.length ? [k.any] : k.intent).some(i => i.rs.has(s) || i.rp.some(p => { const c = s.match(p); return c && c.slice(1).every(n => t.includes(n) || t.includes(split(n)[0]) && split(n)[0].length > 1); })); if (k.intent.length && !k.known || k.top >= .75) return S.every(said);
    const f = fact && parse(fact); return S.every((s, n) => { if (said(s) || ok.has(s.replace(/^(우와|오|앗|저런), /, ''))) return true; const ws = s.split(' '); if (n === 0 && ws.some(w => conj(k.v, w.replace(/,/g, '')))) { echo++; return true; } if (f && n > 0) return s.includes(split(f.s.split(' ').pop())[0]) || /나도 배웠어/.test(s); return false; }) && (echo || S.length > 0);
  }
  isChat(t) { t = this.trim(t); return Math.max(0, ...this.chat.map(c => near(t, c))); }
}
/* 같은 낱말의 활용인지: 산다–사는–살아, 크다–커, 빨갛다–빨개 */
const VO = { 18: [18, 4, 0], 4: [4, 18, 6], 0: [0, 18, 1, 9], 1: [1, 0, 2, 3, 20], 8: [8, 9], 9: [9, 8], 13: [13, 14], 14: [14, 13, 18], 20: [20, 6, 1], 6: [6, 20, 4], 11: [11, 10], 10: [10, 11], 3: [3, 2], 2: [2, 3] };
function conj(a, b) {
  const D = c => { const n = c ? c.charCodeAt(0) - 0xac00 : -1; return n >= 0 && n < 11172 ? [n / 588 | 0, n % 588 / 28 | 0, n % 28] : null; };
  if (a === b) return true; const st = a.length > 1 ? a.replace(/(었어요?|았어요?|었다|았다|었대|았대|었습니다|았습니다|는다|습니다|니다|아요|어요|는대|구나|다|대|어|아|요|야|지|래)$/, '') || a : a, k = st.length - 1; if (b.length < k + 1 || b.length > k + 6 || st.slice(0, Math.max(0, k - 1)) !== b.slice(0, Math.max(0, k - 1))) return false;
  const bu = st.match(/^(.*)([가-힣])[워와우]$/); if (bu && a !== b && !conj.in) { const n = bu[2].charCodeAt(0) - 0xac00; if (n % 28 === 0) { conj.in = true; const y = conj(bu[1] + String.fromCharCode(0xac00 + n + 17) + '다', b); conj.in = false; if (y) return true; } }
  const bl = D(st[k]); if (bl && bl[2] === 17) { const base = st.slice(0, k) + String.fromCharCode(0xac00 + bl[0] * 588 + bl[1] * 28); if (b.startsWith(base) && /^[워우운울웠와왔]/.test(b.slice(base.length)) && b.length <= base.length + 4) return true; }
  const same = (p, q, loose) => p && q && p[0] === q[0] && (p[1] === q[1] || loose && (VO[p[1]] || []).includes(q[1])), z = i => same(D(st[i]), D(b[i]), true);
  if (k > 0 && !(st[k - 1] === b[k - 1] || z(k - 1))) return false; if (!z(k)) return k > 0 && /^[워와러라르지]$/.test(st[k]) && /^[우워와러라르지은니는한]/.test(b[k]);
  const e = b.slice(k + 1); return e.length <= 5 && /^$|^([다고지는은을어아요네던니운우울러라르었았렀해했면며서거데대구인기]|습니|으니|겠)/.test(e);
}

/* ---- 무엇을 어떤 투로 말할지 정하기 ---- */
const STORY = /(이야기|얘기|동화|소설).{0,4}(지어|해 ?줘|해 ?봐|들려|만들|써)|옛날이야기/, ESSAY = /(글|설명문|소개글).{0,3}(써|지어)|자세히|길게|소개해|에 대해(서)? 다 /, DIFF = /비교|차이|(뭐가|어떻게|뭐) 달라/;
const NOW = /^(오늘|어제|내일|지금|방금|아까|요즘|주말|이따|나 |난 |나도|나는 .*(었|았|했|갔|왔|졌|됐|샀|봤)(어|다|음|지)$)|고 싶(다|어)|(하자|할래|갈래|놀자)$/;
const SOS = /죽고 ?싶|자살|자해|죽을래|살기 ?싫|사라지고 ?싶|죽어버리|(나|내가)(만| 하나)? ?(없으면|없어지면|사라지면|없어도).{0,14}(행복|편할|나을 것|잘될|좋을 것)/;
const SOSTEXT = '그 말을 들으니 많이 걱정돼. 지금 정말 힘들구나. 나는 작은 AI라서 큰 힘이 못 되지만, 너는 혼자 견디지 않아도 돼. 지금 바로 가까운 어른이나 믿는 사람에게 말해 줘. 한국이라면 109번으로 전화하면 언제든 이야기를 들어 줘. 당장 위험하면 119에 전화해 줘.';
function subjects(T, t) {                             // 말 속에 나온, 티코가 아는 것들
  const ws = bare(t).replace(/(^| )새 (?=[^\s]+ [^\s]+)/, '$1').split(' '), out = []; for (let i = 0; i < ws.length; i++) for (let n = Math.min(3, ws.length - i); n > 0; n--) { if (n > 1 && ws.slice(i, i + n - 1).some(w => /^(이랑|랑|하고|와|과|은|는|이|가)$/.test(split(w)[1]) && T.byKey.has(T.key(split(w)[0])))) continue; const s = ws.slice(i, i + n).join(' '), c = [s, split(s)[0], s.replace(/(에|에게)$/, '')]; const k = c.map(v => T.key(v)).find(v => T.byKey.has(v)); if (k && !out.includes(k)) { out.push(k); i += n - 1; break; } } return out;
}
const pick = (a, n) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
/* 지어 달라는 부탁(이야기·글·비교)이면 재료를 골라 준다 */
function wish(T, t) {
  const b = bare(t), S = STORY.test(b), W = ESSAY.test(b), M = DIFF.test(b); if (!S && !W && !M) return null;
  const ks = subjects(T, b), of = k => T.items.filter(it => it.key === k), uniq = its => [...new Map(its.map(i => [i.text, i])).values()];
  if (S && !ks.length) { const rest = b.replace(STORY, ' ').replace(/티코야?|재미있는|재밌는|옛날(에)?|짧은|긴|무서운|슬픈|웃긴|신나는|아무거나|아무|하나|한 개|좀|또|다른|나오는|새로운|멋진|이야기|얘기|동화|소설|지어|만들어|들려|해|줘|줄래|봐/g, ' ').trim().split(/\s+/)[0]; if (rest && rest.length > 1) { const s = split(rest)[0]; return { unknown: s.length > 1 ? s : rest }; } }
  if (M) { if (ks.length < 2) return null; const has = (k, p) => of(k).some(i => bare(i.f.p) === bare(p)), df = (k, o) => of(k).filter(i => !has(o, i.f.p)), [p, q] = ks, A = df(p, q), Bq = df(q, p), a = (A.length ? A : of(p))[0], same = (Bq.length ? Bq : of(q)), u = [a, same.find(i => i.f.cop === a.f.cop) || same[0]]; return { mode: 'M', used: u, text: u.map(i => speak(i.text)).join('. ') + '.' }; }
  if (W) { if (!ks.length) return null; const all = uniq(T.chain(of(ks[0])[0].f.s).flatMap(n => n.key === ks[0] ? of(n.key) : []).concat(T.items.filter(i => i.f && i.f.s.includes('의 ') && T.key(i.f.s.split('의 ')[0]) === ks[0]))), u = all.slice(0, 4); return { mode: 'W', used: u, text: u.map(i => speak(i.text)).join('. ') + '.' }; }
  let a = ks[0], keys = [...new Set(T.items.filter(i => i.key && !i.f.s.includes(' ') && !i.f.neg).map(i => i.key))]; if (!a) a = pick(keys, 1)[0]; if (!a) return null; const b2 = ks[1] || (Math.random() < .5 ? pick(keys.filter(k => k !== a && of(k).some(i => !i.f.cop)), 1)[0] : null), v = pick(uniq(of(a)).filter(i => !i.f.cop), 2), u = [...(v.length ? v : of(a).slice(0, 1)), ...(b2 ? pick(of(b2).some(i => !i.f.cop) ? of(b2).filter(i => !i.f.cop) : of(b2), 1) : [])];
  return { mode: 'S', used: u, story: true, text: `옛날 옛날에 이런 이야기가 있었어. ${u.map(i => speak(i.text)).join('. ')}. 끝!` };
}
/* brain.js의 대답을 말하기 재료로 */
function plan(q, r, T) {
  const ask = clean(q).replace(/\|/g, ' ').slice(0, 60), it = (r.used || []).map(i => T.items.find(x => x.id === i)).filter(Boolean);
  if (r.type === 'answer') { if (!it.length || it.some(i => i.k === 'qa') || r.list || it.length > 3) return null; return { mode: /^응!/.test(r.text) ? 'Y' : /^아니,/.test(r.text) ? 'N' : 'D', x: [ask, ...it.slice(0, 3).map(i => i.text)].join('|') }; }
  const f = parse(q), s = (f ? f.s : T.content(q.replace(/에 대해(서)?/, '')).join(' ')).replace(/\|/g, ' ').slice(0, 24); if (!s || r.guess?.length) return null; return { mode: 'U', x: [ask, split(s)[0].length > 1 && !f ? split(s)[0] : s, ...(it[0]?.k === 'fact' ? [it[0].text] : [])].join('|') };
}
/* "다이아몬드가 뭐야?" + "탄소로 된 보석이야" → "다이아몬드는 탄소로 된 보석이야" */
function asFact(q, a) {
  const m = bare(q).match(/^(.{1,30}?)(?:은|는|이|가)?\s(?:뭐|뭔|무엇|누구|어디|언제|얼마|몇 ?\S{0,2})(?:야|지|이야|인지|게|인가요|예요|이에요|일까|알아|뭐야)?(?: 알아)?$/); if (!m || isQuestion(a) || a.length > 80) return null;
  const s = m[1].replace(/^티코야 /, ''), v = bare(a).replace(/^(그건|그거는|그것은|바로) /, ''), pv = parse(v), t = pv && pv.s.includes(s) ? null : `${s}${tail(s) ? '은' : '는'} ${v}`; return t && parse(t) ? t : null;
}
const FALL = () => ['그렇구나! 더 얘기해 줘.', '오, 그랬구나! 그래서 어떻게 됐어?', '그랬구나! 그 얘기 더 듣고 싶어.'][Math.random() * 3 | 0];
B.Tico.prototype.conj = conj;
const out = { Voice, FALL, plan, wish, subjects, asFact, conj, NOW, SOS, SOSTEXT };
if (typeof module === 'object') module.exports = out; else root.TicoVoice = out;
})(globalThis);
