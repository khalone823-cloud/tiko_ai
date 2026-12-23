/* 티코의 읽기: 붙여넣은 긴 글(소설·시·백과·설명문)을 문장으로 나누고, 빠진 주어를 채우고,
   외울 사실을 뽑고, 글에 대한 질문에 글 속에서 답을 찾는다. 글 하나는 기록 {k:'doc', g, i, title, text} 몇 조각으로 저장한다. */
(function (root) {
'use strict';
const node = typeof module === 'object', B = node ? require('./brain') : root.TicoBrain, V = node ? require('./voice') : root.TicoVoice, M = node ? require('./mind') : root.TicoMind;
const { Tico, bare, clean, parse, split, tail, simWord, isMod } = B, { conj } = V, { plain, LOST } = M;
const jo = (w, a, b) => w + (tail(w) ? a : b), eun = w => jo(w, '은', '는'), ya = w => jo(w, '이야', '야'), uniq = a => [...new Set(a)], squash = s => s.replace(/[\s"'“”‘’「」『』《》<>.,!?~·]/g, '').toLowerCase();
const PART = 12000, LONG = 100000;

/* ---------- 글 다듬고 나누기 ---------- */
const QO = '\ue000', END = /[.!?。…]/;
const tidyText = t => String(t).normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\ue000-\uf8ff\u200b-\u200d\ufeff]/g, '').replace(/\[(\d{1,3}|편집|원본 편집|출처 필요|주 ?\d+|각주 ?\d+|[a-z])\]/g, '').replace(/[ \t\u00a0\u3000]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
function sentences(p) {                               // 한 문단 → 문장들 (따옴표 안의 마침표에서는 끊지 않는다)
  const Q = [], s = p.replace(/“[^”]{1,600}”|"[^"]{1,600}"|「[^」]{1,600}」|『[^』]{1,600}』|‘[^’]{1,300}’/g, m => { Q.push(m); return QO + String.fromCharCode(0xe100 + Q.length - 1); }), out = []; let cur = '';
  for (let i = 0; i < s.length; i++) { cur += s[i]; if (!END.test(s[i])) continue; if (END.test(s[i + 1] || '')) continue; if (s[i] === '.' && /[\dA-Za-z]/.test(s[i + 1] || '') || s[i + 1] && !/[\s\ue000)]/.test(s[i + 1]) && !(s[i] === '.' && /[다요죠까네]\.$/.test(cur))) continue; out.push(cur); cur = ''; }
  if (cur.trim()) out.push(cur); return out.map(x => x.trim().replace(/\ue000(.)/g, (_, c) => Q[c.charCodeAt(0) - 0xe100])).filter(x => /[가-힣A-Za-z0-9]/.test(x));
}
const PAST = /(았|었|였|했|갔|왔|됐|렸|졌|봤|났|셨|겼|켰|썼|샀|잤|녔|쳤|꼈|뒀|줬|섰|탔|컸|떴)(다|어|어요|습니다|지|네|고|는데|지만)[.!]?$/, POLITE = /(습니다|니다|어요|아요|예요|에요|세요|죠)[.!?]?$/, FIN = /(다|요|까|네|라|자|어|아|지|구나|니|리|오|소서|듯|뿐|것|해|여)[.!?…]*$/;
const HEAD = l => l.match(/^=+ ?(.+?) ?=+$/)?.[1] || l.match(/^#+ (.+)$/)?.[1] || (l.length <= 24 && /^\d+(\.\d+)*\.? \S/.test(l) && !FIN.test(l) ? l.replace(/^[\d.]+ /, '') : null);
/* 이 글이 "한 줄에 하나씩 적은 지식"이 아니라 이어진 글인지 */
function isText(raw) {
  const t = tidyText(raw), L = t.split('\n').filter(Boolean); if (t.length < 40) return false;
  const isP = l => /\t| \| |→|=>|^[^=\s]+ ?= ?[^=\s]+$/.test(l), pair = L.filter(isP).length; if (pair > L.length * .5) return false; const S = L.filter(l => !isP(l)).flatMap(sentences);
  if (S.length < 3 && L.length < 4) return t.length > 160; const alone = S.filter(s => { const b = bare(s), f = parse(b); return f && !PAST.test(b) && b.length < 45 && new RegExp(`^${esc(f.s)}(은|는) `).test(b) && !/^(그|이것|그것|이|이는|그녀|나|저)$/.test(f.s); });
  return !(alone.length === S.length && (pair || L.length >= S.length || S.length <= 5)); }
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function kindOf(t, L) {
  const body = L.filter(l => !HEAD(l)), S = body.flatMap(sentences), dot = body.filter(l => /[.!?…"”]$/.test(l)).length / body.length, mid = body.map(l => l.length).sort((a, b) => a - b)[body.length >> 1];
  if (/^=+ ?.+ ?=+$/m.test(t) || /^#+ /m.test(t)) return '글'; if (body.length >= 4 && mid <= 24 && dot < .5) { const col = body.filter(l => /[:：\t]/.test(l)).length; if (col < body.length * .4) return '시'; }
  const past = S.filter(s => PAST.test(s.replace(/["”]$/, ''))).length / S.length, talk = S.filter(s => /["“”]/.test(s)).length, who = (t.match(/(말했|물었|외쳤|속삭|대답했|웃었|울었|바라보|중얼|소리쳤|생각했|걸었|달렸|앉았)/g) || []).length, dates = (t.match(/\d{3,4}년|세기|%|㎞|km|㎏|kg/g) || []).length;
  return past > .45 && who + talk >= Math.max(1, S.length * .06) && who + talk > dates || talk > S.length * .25 ? '이야기' : '글';
}

const VI = /(기울|줄|늘|움직|보|쌓|높|먹|붙|끓|죽|녹|속|섞|들|모|쓰|놓|벌|반짝|펄럭|숙|매달|덮|절|망설|끄덕|글썽|술렁|출렁|서성|속삭)$/;
/* ---------- 문장 끝을 티코 말투로 ---------- */
const dec = c => { const n = (c || '').charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? [n / 588 | 0, n % 588 / 28 | 0, n % 28] : null; }, comp = (l, v, t = 0) => String.fromCharCode(0xac00 + l * 588 + v * 28 + t);
function soft(s) {
  s = s.replace(/[.\s]+$/, ''); if (/[!?…"”]$/.test(s)) return s; const i = s.lastIndexOf(' ') + 1, h = s.slice(0, i), w = s.slice(i); let m;
  const st = x => { const d = dec(x.slice(-1)); return d ? plain(d[2] === 4 ? LOST[x.slice(0, -1) + comp(d[0], d[1])] || x.slice(0, -1) + comp(d[0], d[1]) : x) : null; };
  if (/까요?$|나요$/.test(w)) return s + '?'; if (m = w.match(/^(.+?)(이에요|예요|이예요)$/)) return h + ya(m[1]); if (/[가-힣]요$/.test(w)) return h + w.slice(0, -1); if (m = w.match(/^(.*)(이었|였)(다|습니다)$/)) return h + m[1] + (m[2] === '였' ? '였어' : '이었어'); if (m = w.match(/^(.*[가-힣])(다|습니다)$/)) if (dec(m[1].slice(-1))?.[2] === 20) return h + m[1] + '어';
  if (/아니(다|며|ㅂ니다)$|아닙니다$/.test(w)) return h + w.replace(/아니다$|아닙니다$/, '아니야'); if (m = w.match(/^(.+?)(이다|입니다)$/)) return h + (m[2] === '이다' && VI.test(m[1]) ? m[1] + '여' : ya(m[1]));
  let r = null; if (m = w.match(/^(.+)는다$/)) r = plain(m[1]); else if (m = w.match(/^(.+)습니다$/)) r = plain(m[1]); else if (/니다$/.test(w) && dec(w.slice(-3, -2))?.[2] === 17) { const d = dec(w.slice(-3, -2)), x = w.slice(0, -3) + comp(d[0], d[1]); r = plain(LOST[x] || x); } else if (/다$/.test(w) && w.length > 1) { const x = w.slice(0, -1); r = dec(x.slice(-1))?.[2] === 4 ? st(x) : /하$/.test(x) || dec(x.slice(-1)) ? plain(x) : null; }
  return r ? h + r : s;
}

/* ---------- 읽기 ---------- */
const TIME = /^((?:그러면|그러나|하지만|그런데|그리고|그래서|그러자|또한|또|한편|따라서|즉|이때|그때|결국|마침내|드디어|그러다가?|그 ?후|이후|이어|특히|예를 들어|다만|반면|이처럼|문득|갑자기),? |(?:어느|그|다음|이튿|그다음|며칠|몇|어떤|이) ?(?:날|해|달|주|순간|무렵|뒤|후|년)(?: (?:아침|새벽|낮|오후|저녁|밤|뒤|후))?(?:에|부터|에는)?,? |(?:어젯밤|오늘|어제|아침|저녁|새벽|밤|한밤중|한참|잠시|얼마|오랫동안)(?:에|이| 뒤| 후)?,? |\d[\d~,.]*(?:년|월|일|세기|시)(?:대|경|에|부터|에는)?,? )+/;
const HE = /^(그|그녀|그분|그 아이|그 사람|녀석|그 소년|그 소녀|그 남자|그 여자)$/, IT = /^(그것|이것|이|이들|이곳|그곳|이 \S+|그 \S+)$/, HUMAN = /(말하|말했|묻|물었|외치|외쳤|속삭|대답|웃|울|걷|걸었|달려|달렸|앉|생각|바라보|쳐다|중얼|소리쳤|소리치|고개|손|눈을|썼|읽|입을|잠|일어났|끄덕|기다|떠났|돌아왔|만났|안았|잡았)/;
const head = s => { const w = s.split(' ').pop(); if (/(고양|호랑|원숭|거북|부엉|달팽|어린|젊은|늙은|멍멍|야옹|개구쟁|멋쟁|난쟁|지팡|어린아|아|사|차|나|놀|길|깊|높)이$/.test(w)) return w; return w.length > 2 && w.endsWith('이') && tail(w.slice(0, -1)) ? w.slice(0, -1) : w; };
function subj(b) { const c = b.replace(TIME, ''), f = parse(c); if (!f || f.s.length > 40) { const d = c.match(/^((?:\S+의 )?[가-힣]{2,}?)도 (?=\S)/); if (d && !/^(아무|그래|적어|누구|아직|하나|조금)$/.test(d[1])) return subj(b.slice(0, b.length - c.length) + eun(d[1]) + c.slice(d[0].length - 1)); return null; } const w = c.slice(f.s.length).match(/^(은|는|이|가)(?= )/); if (!w) return null; return { s: f.s.replace(/^.*, /, '').replace(/^(?:.*(?:에서|에게|으로|[을를]) )(?=\S+$)/, ''), top: /^(은|는)/.test(w?.[1] || ''), pre: b.slice(0, b.length - c.length), rest: c.slice(f.s.length + (w ? 1 : 0)).trim(), f }; }
function read(T, title, text) {
  text = tidyText(text); let L = text.split('\n').filter(Boolean); if (!L.length) return null; const kind = kindOf(text, L), blocks = text.split('\n\n').map(b => b.split('\n').filter(Boolean)); let t0 = '';
  const first = HEAD(L[0]) || L[0], isT = L.length > 1 && first.length <= 40 && !/[.!?…"”]$/.test(first) && (kind === '시' ? blocks[0].length === 1 || !!HEAD(L[0]) : !/(다|요)$/.test(first) || !!HEAD(L[0]));
  if (isT) { t0 = first.replace(/ ?[-–|] ?(위키백과|나무위키|위키|Wikipedia).*$/, '').replace(/^(제목|title) ?[:：] ?/i, '').replace(/^[《『<"“]|[》』>"”]$/g, ''); blocks[0].shift(); if (!blocks[0].length) blocks.shift(); }
  const lines = [], facts = [], seen = new Set(), def = {}; let ent = null, top = null, person = null, sec = '', lastTalk = null;
  const fact = (x, l) => { if (/\?\s*$|까요?$|나요$/.test(x.trim())) return; const nm = bare(x).match(/^(.+?)(?:은|는|을|를) (\S+?)(?:이라고|라고)도? (?:불러|부르|부른|불린|불리|한다|합니다|해요)\S*$/); if (nm) x = `${eun(nm[2])} ${nm[1]}이다`; x = bare(x); if (/요$/.test(x)) x = soft(x); x = x.replace(/(이었|였)(다|습니다)$/, m => /^였/.test(m) ? '다' : '이다').replace(/,/g, ''); if (x.length > 110 || seen.has(x)) return; x = x.replace(/^(.*\S)이다$/, (_, a) => ya(a)); const f = parse(x); if (!f || f.s.length > 30 || /^(나|저|우리|너|그|이|것|수|등|때|및)$/.test(f.s) || /["“”]/.test(x)) return; seen.add(x); facts.push({ text: x, l }); };
  if (kind === '시') {
    blocks.forEach((bl, st) => { let cur = []; bl.forEach((l, i) => { cur.push(l); if (FIN.test(l) || i === bl.length - 1 || cur.length > 4) { const raw = cur.join(' / '); for (const r of pieces(cur.join(' ').replace(/,(?= )/g, '\ue001')).map(x => x.replace(/\ue001/g, ','))) { const sj = subj(bare(r)); lines.push({ i: lines.length, text: r, raw, s: sj ? sj.s : null, st }); } cur = []; } }); });
    return done();
  }
  for (const bl of blocks) for (let raw of bl) {
    const h = HEAD(raw); if (h || raw.length <= 14 && !/[.!?…"”다요]$/.test(raw) && !/[:：]/.test(raw) && bl.length === 1 && lines.length) { sec = h || raw; continue; } raw = raw.replace(/^[-•*·※○●▶▷◦]\s*/, ''); let m;
    if (kind === '글' && (m = raw.match(/^([가-힣A-Za-z ]{1,14}) ?[:：\t] ?([^:：]{1,80})$/)) && !/(다|요)\.?$/.test(raw) && (ent || t0)) { const e = ent || t0; add(`${e}의 ${jo(m[1].trim(), '은', '는')} ${ya(m[2].trim())}`, raw, e, 0); continue; }
    for (const src of sentences(raw)) line(src);
  }
  return done();
  function add(res, src, s, fc, o = {}) { const l = { i: lines.length, text: res, src, s, sec, ...o }; lines.push(l); if (fc !== null) fact(res, l.i); return l; }
  function line(src) {
    let s = src; const said = src.match(/["“「]([^"”」]+)["”」]/);
    if (kind === '글') s = s.replace(/ ?[(（]([^()（）]*)[)）]/g, (_, x) => { const e = x.match(/영어 ?[:：] ?([A-Za-z][A-Za-z .'-]{1,40})/); if (e && !lines.length) def.en = e[1].trim(); return ''; });
    let b = bare(s.replace(/["“”]/g, m => said && kind === '이야기' ? m : '')); if (kind === '글') b = b.replace(/^(그러면|그럼|이처럼|이렇게|그래서|그러나|하지만|그런데|그리고|또한|또|한편|따라서|특히|다만|반면),? /, ''); const sj = subj(said ? bare(src.replace(said[0], ' ').replace(/^ +/, '')) : b); let who = sj?.s || null; const ask = /\?\s*$/.test(src) && !said;
    if (kind === '이야기') {
      if (said) { const pl = lines[lines.length - 1]; const only = squash(src.replace(said[0], '')).length < 2; let sp = who && (sj.top || /(말|묻|물|외|속삭|대답|중얼|소리)/.test(src.replace(said[0], ''))) ? who : null; if (only) sp = lastTalk || (pl && !pl.talk ? pl.s : null); if (sp && HE.test(sp)) sp = person || sp; if (sp && !only) person = sp; lines.push({ i: lines.length, text: src, src, s: sp, sec, quote: said[1], talk: true }); lastTalk = null; return; }
      if (sj && HE.test(who) && person) { b = `${sj.pre}${jo(person, sj.top ? '은' : '이', sj.top ? '는' : '가')} ${sj.rest}`; who = person; } else if (!sj && (person || top) && !/때문이|덕분이/.test(b)) { const p = top || person; who = p; b = `${eun(p)} ${b}`; }
      const P = pieces(b), l = { i: lines.length, text: P[0], src, s: who, sec }; lines.push(l); P.slice(1).forEach(x => { const z = subj(x); lines.push({ i: lines.length, text: x, src, s: z ? z.s : who, sec }); }); if (sj && (sj.top || HUMAN.test(b)) && who && who.length < 16 && !IT.test(who) && who !== '것') { top = who; if (HUMAN.test(sj.rest) || !person) person = who; } lastTalk = /(말했다|물었다|외쳤다|대답했다|속삭였다|입을 열었다|소리쳤다)$/.test(b) ? who : null;
      const c = parse(b.replace(TIME, '')); if (c && c.s.length < 24 && /(이다|다|이었다|였다)$/.test(b) && /(이었|였)다$|[^하]이다$/.test(b) && !VI.test(b.replace(/(이었|였|이)다$/, '')) && !/때문이|것이|것 같|뿐이/.test(b)) fact(b.replace(TIME, ''), l.i); return;
    }
    // 설명하는 글: 주어가 빠졌으면 앞에서 말하던 것으로 채운다
    const cl = pieces(b); let cur = null;
    cl.forEach((c, n) => {
      let q = subj(c); if (q && /^(이것|그것|이|그)$/.test(q.s)) { add(c, src, null, null); return; } const e = ent || top || t0;
      if (!q && !ent && /(에는|에서는|에) (.+ )?\S+(이|가) \S*(있|없|살|많)/.test(c)) who = null;
      else if (!q) { const p = cur || (lines.length || t0 ? (ent || top || t0) : null); if (p) { c = `${eun(p)} ${c}`; q = subj(c); who = p; } }
      else if (IT.test(q.s) || HE.test(q.s)) { if (e) { c = `${q.pre}${jo(e, q.top ? '은' : '이', q.top ? '는' : '가')} ${q.rest}`; who = e; } }
      else if (!q.top && ent && !c.includes(ent)) { who = ent; c = `${eun(ent)} ${c}`; }
      else if (ent && q.top && !c.includes(ent) && !T.byKey.has(T.key(q.s)) && !def[q.s] && !/^(이|그|저|두|세|모든|어떤|다른|일부) /.test(q.s) && q.s.split(' ').length < 4) { who = q.s; c = `${q.pre}${ent}의 ${eun(q.s)} ${q.rest}`; cur = null; }
      else { who = q.s; if (q.top && !n) top = q.s; cur = q.s; }
      if (!lines.length && !ent && n === 0 && q?.top && q.s.split(' ').length < 4 && (!t0 || squash(t0).includes(squash(q.s)) || squash(q.s).includes(squash(t0))) && /(이다|입니다|이며|이고|이야|다)$/.test(c)) { ent = q.s; def[q.s] = 1; }
      add(c, src, who, ask ? null : 0, { ask }); if (def.en && ent) { fact(`${ent}의 영어 이름은 ${def.en}이다`, 0); def.en = null; }
    });
  }
  function pieces(b) {                                // "몸길이는 70cm이고 꼬리는 40cm이다" → 두 조각
    if (b.length > 160) return [b]; const past = PAST.test(b), ws = b.split(' '), o = []; let cur = [];
    ws.forEach((w, i) => { const nx = ws[i + 1] || ''; let e = null; const c = w.replace(/,$/, ''); let m; if (i < ws.length - 1 && cur.length && !/^(있|싶|나|않|못)/.test(nx)) { if (m = c.match(/^(.{2,}?)(이고|이며|이자|이지만)$/)) e = m[1] + '이다'; else if ((m = c.match(/^(.+?)(고|으며|며|지만)$/)) && (/,$/.test(w) || /며$|지만$/.test(c) || /(은|는|이|가)$/.test(split(nx)[1])) && !(/^(하|들|타|가지|데리|안|두|놓)고$/.test(c) || c === '그리고' && !/[을를]$/.test(ws[i - 1] || ''))) { const x = m[1], d = dec(x.slice(-1)); e = !d ? null : tail(x) === 20 || /[으]$/.test(x) ? x + '다' : T.vocab().has(x) && !tail(x) && x.length > 1 ? x + '이다' : fin(x, past); } }
      cur.push(e || w); if (e) { o.push(cur.join(' ')); cur = []; } }); if (cur.length) o.push(cur.join(' ')); return o.length > 4 ? [b] : o;
  }
  function fin(x, past) { const d = dec(x.slice(-1)); if (past) { const p = plain(LOST[x] && false ? LOST[x] : x), e = p && dec(p.slice(-1)); if (e && !e[2]) return p.slice(0, -1) + comp(e[0], e[1], 20) + '다'; } if (/(있|없|같|않|많|적|작|높|낮|넓|좁|깊|짧|얇|굵|밝|옳|좋|하얗|빨갛|까맣|노랗|파랗)$/.test(x) || /(크|쁘|르|기|둥글|길|멀|달|강하|약하|단단하|비슷하|중요하|유명하|다양하|필요하|가능하|독특하|풍부하|온순하|깨끗하|따뜻하)$/.test(x) && !/(흐르|부르|오르|기르|자르|고르|모르|옮기|즐기|남기|생기|숨기)$/.test(x)) return x + '다'; return d[2] === 0 ? x.slice(0, -1) + comp(d[0], d[1], 4) + '다' : d[2] === 8 ? x.slice(0, -1) + comp(d[0], d[1], 4) + '다' : x + '는다'; }
  function done() {
    const cnt = new Map(), df = new Map(); for (const l of lines) { l.b = bare(l.text.replace(/["“”‘’「」『』《》,]/g, ' ')); l.toks = l.b.split(' ').filter(Boolean).map(w => { const x = w.replace(/[^가-힣A-Za-z0-9%~.-]/g, ''); return { w: x, k: T.canon(T.last(split(x)[0])) }; }).filter(x => x.w); l.toks.push(...l.toks.flatMap((x, i, a) => /..고$/.test(x.w) && /^있/.test(a[i + 1]?.w || '') ? [{ w: x.w.slice(0, -1) + '다', k: x.w.slice(0, -1) }] : [])); for (const k of new Set(l.toks.map(x => x.k))) df.set(k, (df.get(k) || 0) + 1); }
    for (const l of lines) if (l.s) { const h = head(l.s); if (!l.s.includes('의 ') && (h.length > 1 || /^[나형딸왕쥐곰저]$/.test(h)) && !/^(것|때문|순간|소리|마음|목소리|얼굴|눈물|하늘|바람|시간|아무)$/.test(h)) { const o = cnt.get(h) || { n: 0, p: 0 }; o.n++; if (l.talk || HUMAN.test(l.b)) o.p += l.talk ? 2 : 1; cnt.set(h, o); } }
    const freq = [...cnt].filter(x => x[0] !== '나').sort((a, b) => b[1].n - a[1].n)[0]?.[0], cast = kind === '이야기' ? [...cnt].filter(([h, o]) => /(할머니|할아버지|엄마|아빠|아버지|어머니|선생님|소년|소녀|고양이|강아지|왕|공주|친구)$/.test(h) || o.p > 0 && (o.n > 1 || o.p > 1)).sort((a, b) => b[1].n + b[1].p - a[1].n - a[1].p).map(x => x[0]) : [];
    const name = title || t0 || (kind === '시' ? lines[0]?.raw.split(' / ')[0].slice(0, 20) : kind === '이야기' ? (cast.find(c => c !== '나') ? `${cast.find(c => c !== '나')} 이야기` : '') : ent || freq || '') || bare(lines[0]?.text || '글').slice(0, 20);
    const subs = new Set(cnt.keys()); return { title: name.slice(0, 40), subs, kind, lines, facts: facts.slice(0, 600), cast, df, ent, len: text.length };
  }
}

/* ---------- 요약: 앞·가운데·끝에서 중요한 문장 고르기 ---------- */
const STOP = /^(있|없|하|되|것|수|때|그|이|저|및|등|더|잘|안|못|아주|매우|그리고|그러나|대한|위해|통해|따라|말)$/;
function summary(D, n = 4) {
  const L = D.lines.filter(l => !l.talk && l.b.length > 8), W = L.length ? L : D.lines, tf = k => k.length < 2 || STOP.test(k) ? 0 : Math.log(1 + (D.df.get(k) || 0)), sc = (l, i) => { const ks = uniq(l.toks.map(x => x.k)); return ks.reduce((a, k) => a + tf(k), 0) / Math.sqrt(3 + ks.length) + (i ? 0 : 1.5) + (l.i === D.lines.length - 1 && D.kind === '이야기' ? 1 : 0) + (D.cast.includes(head(l.s || '')) ? .5 : 0) - (l.b.length > 110 ? 1 : 0); };
  n = Math.min(n, Math.max(1, Math.ceil(W.length / 3))); const out = []; for (let g = 0; g < n; g++) { const a = Math.floor(g * W.length / n), z = Math.floor((g + 1) * W.length / n); let best = null, bs = -1e9; for (let i = a; i < z; i++) { const v = sc(W[i], i); if (v > bs) { bs = v; best = W[i]; } } if (best) out.push(best); } return out;
}
const nouns = D => { const c = new Map(); for (const l of D.lines) for (const x of l.toks) { const [a, j] = split(x.w); if (/^(은|는|이|가|을|를|의|에|에서|에는|처럼|로|으로)$/.test(j) && a.length && !STOP.test(a) && !(j === '은' || j === '는') || (j === '은' || j === '는') && l.s && head(l.s) === a) c.set(a, (c.get(a) || 0) + 1); } return [...c].sort((a, b) => b[1] - a[1]).map(x => x[0]); };
const FEEL = [['따뜻한', /따뜻|엄마|품|포근|햇살|봄|등불|난로|미소|안아/g], ['쓸쓸한', /쓸쓸|외로|홀로|혼자|빈 |그리|떠나|겨울|낙엽|가을|이별|눈물|대답이 없/g], ['정겨운', /할아버지|할머니|고향|감나무|마당|담을|동네|밥상|외갓집/g], ['무서운', /무서|어둠|비명|피|그림자|공포|떨리|귀신|괴물/g], ['신나는', /신나|웃|달려|노래|춤|축제|환호|뛰/g], ['슬픈', /슬프|슬픔|울음|울었|눈물|죽|잃/g], ['신비로운', /달빛|별|은색|빛나|마법|꿈|신비|이상한/g], ['고요한', /고요|조용|잔잔|눈이 내|밤|새벽|침묵/g]];

/* ---------- 글 속에서 답 찾기 ---------- */
const WHO = /^(누가|누구|누구가|누구는|누구야|누군지)$/, WHQ = /^(누가|누구\S*|누군\S*|어디\S*|언제\S*|뭐\S*|뭘|뭔\S*|무엇\S*|무슨|어떤|어떻게|왜|몇|얼마\S*|며칠\S*|어느)$/, SKIP = /^(그럼|그러면|그런데|근데|혹시|글에서|글에|소설에서|소설에|시에서|시에|이야기에서|이야기에|책에서|알려줘|알려|말해줘|설명해줘|줘|있어|거야|건데|일이|했어|해|하고|것|대해|대해서|티코야)$/;
const TW = /(년|월|일|날|밤|아침|저녁|낮|새벽|때|전|후|뒤|[\d한두세네섯곱덟홉열] ?시|봄|여름|가을|겨울|세기|동안|무렵|어제|오늘|내일|매일)(에|에는|부터|까지|대에|경|경에)?$/;
function phrase(ws, i) { let a = i; while (a > 0 && i - a < 5) { const p = ws[a - 1], [b, j] = split(p); if (/,$/.test(p)) break; if (j === '의' || !j && !/(다|고|서|며|게|히|이|나|아|어|여|려|져|해|러|도|워|와)$/.test(p) && !TIMEW.test(p) || tail(p) === 4 && !/^(은|는)$/.test(j) || /^(은|는)$/.test(j) && !NOUNISH.has(b) && isMod(b)) a--; else break; } return ws.slice(a, i + 1).join(' '); }
const TIMEW = /^(매일|항상|자주|가끔|주로|다시|이미|아직|먼저|함께|모두|너무|정말|아주|매우|더|잘|안|못|곧|또|약)$/; let NOUNISH = new Set();
function pull(D, l, q) {                              // 묻는 것에 맞는 도막: 어디 → "등대 아래"
  const ws = l.b.split(' '), cut = s => { const w = s.split(' '), x = w.pop(); return [...w, split(x)[0]].join(' '); }; NOUNISH = D.nn ??= new Set(D.lines.flatMap(x => x.s ? [x.s.split(' ').pop()] : [])); const find = re => { for (let i = ws.length - 1; i >= 0; i--) if (re(ws[i], split(ws[i]), i)) return phrase(ws, i); return null; };
  if (/뭐라고|무슨 말|뭐래/.test(q)) return l.quote ? `"${l.quote}"` : null; if (/누구(에게|한테|랑|와|하고)/.test(q)) { const r = find((w, [, j]) => /^(에게|한테|께|와|과|랑|이랑|에게서)$/.test(j)); return r && cut(r); } if (/누가|누구/.test(q)) { const c = l.b.match(/(?:은|는) (\S+?)(?:이|가) \S.* 것(이|은)/); if (c) return c[1]; } if (/누가|누구/.test(q)) return l.s && !/(것|때문)$/.test(l.s) ? l.s : null;
  if (/어디를/.test(q)) { const r = find((w, [, j]) => /^(을|를)$/.test(j)); return r && cut(r); }
  if (/어디/.test(q)) { const w0 = /어디까지/.test(q) ? /^까지$/ : /어디(서|에서)/.test(q) ? /^에서(는)?$/ : /어디에/.test(q) ? /^(에|에서|에는|에서는)$/ : /어디로/.test(q) ? /^(으로|로|에)$/ : /^(에|에서|에는|에서는|으로|로)$/; const r = find((w, [a, j]) => w0.test(j) && !TW.test(w) && !/(때문|덕분|동안|정도|후|전|사실|이름)$/.test(a) && !(/로$/.test(j) && /(것|손|눈|목소리|글씨|말|마음|이유|색)$/.test(a))); return r && cut(r); }
  if (/색/.test(q)) { const m = l.b.match(/(?:^| )([가-힣]*색)(?=[은는이가을를으의 ]|$)/) || l.b.match(/(?:^| )((?:새)?(?:빨갛|빨간|파랗|파란|노랗|노란|하얗|하얀|까맣|까만|푸르|푸른|붉|검|희)[가-힣]*)/); if (m && m[1] !== '색') return m[1]; if (/무슨 색|어떤 색/.test(q)) return null; }
  if (/언제|몇 ?(년|월|시|일)( |에|이|$)/.test(q)) { const t = l.b.match(TIME); if (t && /\d|날|밤|아침|저녁|새벽|해|달|뒤|후/.test(t[0])) return t[0].replace(/,? $/, '').replace(/^(그러나|하지만|그리고|그런데) /, '').replace(/에$/, ''); const r = find(w => TW.test(w) && w.length > 1); return r && r.replace(/(에|에는)$/, ''); }
  { const u = /며칠/.test(q) ? '일' : (q.match(/몇 ?([가-힣]+?)(이야|야|이나|이|을|를|까지|나|에|로|으로|인지|정도)?(?= |$)/) || [])[1]; if (u && u.length < 5) { const m = l.b.match(new RegExp(`((?:약 |대략 |모두 |총 |매일 |새벽 |아침 |저녁 |밤 |오전 |오후 )*(?:\\d[\\d,.~]*|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열\\S?|스무|수십|수백|수천|몇|삼|사|오|육|칠|팔|구|십)(?:십|백|천|만|억)* ?${esc(u)})`)); return m ? m[1].trim() : null; } }
  if (/몇|얼마|며칠/.test(q)) { const m = l.b.match(/(약 |대략 )?(\d[\d,.~-]*( ?(cm|m|km|kg|g|%|개|명|마리|살|년|월|일|시간|분|초|번|권|원|도|종|만|억|천|센티미터|미터|킬로그램|제곱킬로미터|척|층|대|회|가지|쌍))*|(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두|열세|스무|스물|서른|마흔|쉰|수십|수백|수천|몇|삼|이|사|오|육|칠|팔|구|십) (개|명|마리|살|년|월|일|시간|분|번|권|가지|쌍|대|층|해|달|척|그루|송이|장))/); return m ? m[0].trim() : null; }
  if (/뭘|무엇을|뭐를|무얼|(무슨|어떤) \S+[을를]|^.*(^| )뭐 /.test(q)) { const r = find((w, [, j]) => /^(을|를)$/.test(j)); return r && cut(r); } if (/뭐가|무엇이|(무슨|어떤) \S+[이가] /.test(q)) { const r = find((w, [a, j]) => /^(이|가)$/.test(j)); return r ? cut(r) : l.s; }
  if (/뭐야|무엇|뭔/.test(q)) { const m = l.b.match(/(?:은|는|이|가) (.+?)(?:이었다|였다|이다|이야|야|입니다|이었어|였어)$/); return m ? m[1] : null; } return undefined;
}
function seek(T, D, q) {
  const b = bare(q), qs = b.split(' ').filter(w => !WHQ.test(w) && !SKIP.test(w)), tt = squash(D.title), K = qs.filter((w, i) => !(/몇 ?$/.test(b.slice(0, b.indexOf(w))) && !/(까지|에)$/.test(w)) && !(/(무슨|어떤) 색/.test(b) && /^색/.test(w))).map(w => ({ w, k: T.canon(T.last(split(w)[0])), j: split(w)[1] })).filter(x => x.k && !(tt.includes(squash(x.k)) && x.k.length > 1 && D.kind !== '글' && !D.cast.includes(x.k) && qs.length > 2)); if (!K.length) return null;
  const N = D.lines.length, idf = k => Math.log(1 + (N + 1) / ((D.df.get(k) || 0) + .5)); let best = null;
  const memo = new Map(), stem2 = z => z.replace(/(하|할|한|해|했|합|함|되|된|될|돼|됐)[가-힣]{0,4}$/, ''), sim = (x, t) => { const id = x.w + '|' + t.w + '|' + t.k; let h = memo.get(id); if (h !== undefined) return h; h = 0; if (t.k === x.k || t.w === x.w) h = 1; else { if (t.k.length > 1 && x.k.length > 1 && (t.k.startsWith(x.k) || x.k.startsWith(t.k) && t.k.length > 2 || x.k.length > 2 && t.k.endsWith(x.k) || t.k.length > 2 && x.k.endsWith(t.k))) h = .85; if (conj(t.w, x.w)) h = .95; else { const p = stem2(x.w); if (p.length > 1 && p !== x.w && p === stem2(t.w)) h = Math.max(h, .93); if (!h && x.k.length > 2 && simWord(x.k, t.k) > .75) h = .7; } } memo.set(id, h); return h; };
  for (const l of D.lines) { let a = 0, z = 0, hit = 0; for (const x of K) { const last = x === K[K.length - 1], g = idf(x.k) * (last && !x.j ? .8 : 1); z += g; let h = 0; for (const t of l.toks) { const s = sim(x, t); if (s > h) { h = s; if (h === 1) break; } } if (h) { a += g * h; hit++; } }
    if (!hit) continue; let cov = a / z; const s0 = K.find(x => /^(은|는|이|가)$/.test(x.j)); if (s0 && l.s && head(l.s) === s0.k) cov += .08; else if (s0 && l.s && D.cast.includes(s0.k) && head(l.s) !== s0.k) cov -= .15; const p = pull(D, l, b); if (p === null) cov *= .62; if (l.talk && !/뭐라고|말/.test(b)) cov -= .05; if (l.ask) cov -= /(^| )왜( |$)/.test(b) ? 0 : .4; if (/어디에? ?(있|위치)/.test(b) && /에 (있|위치)/.test(l.b)) cov += .1; if (!best || cov > best.cov + 1e-6) best = { l, cov, p, hit, n: K.length }; }
  return best;
}
const fmt = l => l.talk ? soft(l.src) : soft(l.text);
const name = D => `"${D.title}"`;
const say = (D, text, L = [], o = {}) => ({ say: text, used: uniq(L.map(l => `${D.id}.${l.i}`)), doc: D.id, at: L.length ? L[L.length - 1].i : undefined, tag: `${name(D)}에서 읽었어`, ...o });
const join = L => L.map(fmt).map(x => /[.!?…"”]$/.test(x) ? x : x + '.').join(' ');
/* 글에 대한 부탁: 요약, 등장인물, 결말, 그다음 … */
function command(T, raw, ctx) {
  const Ds = T.docs || []; if (!Ds.length) return null; const b = bare(raw).replace(/^티코야 /, ''), sq = squash(b), named = Ds.filter(d => squash(d.title).length > 1 && sq.includes(squash(d.title))).sort((x, y) => y.title.length - x.title.length)[0], cur = Ds.find(d => d.id === ctx?.doc), word = /(이|그|방금|아까|읽은|붙여넣은|저|위|그 ?긴)? ?(글|소설|시|이야기|얘기|본문|책|문서|기사|동화|작품)(은|는|이|가|을|를|의|에|에서|에는|야|좀|$| )/.test(b), D = named || cur || Ds[Ds.length - 1], on = named || word || cur; let m;
  if (/((무슨|어떤|뭔) ?(글|책|소설|시|이야기)|읽은 ?(글|책|거|것|게|소설|시)).*(읽|알|배웠|기억|뭐|있|알려)/.test(b) && !/요약|내용|줄거리/.test(b)) return { say: `지금까지 읽은 글은 ${Ds.slice(-10).map(name).join(', ')}${Ds.length > 10 ? ' 등' : ''} 모두 ${Ds.length}편이야. 내용을 물어봐!`, used: [], doc: D.id };
  if (cur && ctx.q && /^(왜|왜요|왜 ?그래|왜 ?그랬(어|대|을까)|이유가? ?뭐야|어째서)$/.test(b)) { const r = docAsk(T, `왜 ${bare(ctx.q).split(' ').filter(w => !WHQ.test(w)).join(' ')}`, ctx); if (r && !r.miss) return r; }
  if (/지어 ?줘|지어 ?봐|써 ?줘|써 ?봐|만들어/.test(b)) return null;
  if (/요약|줄거리/.test(b) || on && /무슨 ?(내용|이야기|얘기|글|소설|시)|내용.*(뭐|알려|말해|설명|어떻)|(내용|글|소설|시)(이|은)? ?뭐야|정리해|간단히|어떤 ?(내용|이야기|글|소설|시)|에 대해.*(알려|말해|설명)|뭐에 대한/.test(b) && (named || !/^\S+에 대해/.test(b) || word)) {
    const L = summary(D, /짧게|한 ?(줄|문장)/.test(b) ? 1 : /자세히|길게/.test(b) ? 8 : 4);
    if (D.kind === '시') return say(D, `${name(D)}${tail(D.title) ? '은' : '는'} ${uniq(D.lines.map(l => l.st)).length}연으로 된 시야. ${nouns(D).slice(0, 6).join(', ')} 같은 말이 나와. ${join(L.slice(0, 2))}`, L); return say(D, `${D.kind === '이야기' && D.cast.length ? `${D.cast.slice(0, 3).join(', ')}${D.cast.length > 1 ? '이 나오는 이야기야.'.replace(/^이/, tail(D.cast.slice(0, 3).pop()) ? '이' : '가') : `${tail(D.cast[0]) ? '이' : '가'} 나오는 이야기야.`} ` : ''}${join(L)}`, L);
  }
  if ((/등장 ?인물|주인공|나오는 ?(사람|인물)/.test(b) || on && /누가 ?(나와|나오|등장)/.test(b))) { const C = D.cast; if (!C.length) return say(D, `이 글에서는 등장인물을 못 찾았어. 대신 ${nouns(D).slice(0, 5).join(', ')} 이야기가 나와.`); const L = D.lines.filter(l => l.s && head(l.s) === C[0]).slice(0, 1); if (/주인공/.test(b)) return say(D, `주인공은 ${C[0]}인 것 같아. 제일 많이 나오거든! ${join(L)}`, L, { s: C[0] }); return say(D, `${C.slice(0, 8).join(', ')}${tail(C.slice(0, 8).pop()) ? '이' : '가'} 나와.`, L); }
  if (on && /느낌|분위기/.test(b)) { const t = D.lines.map(l => l.b).join(' '), F = FEEL.map(([n, re]) => [n, uniq(t.match(re) || [])]).filter(x => x[1].length).sort((x, y) => y[1].length - x[1].length); return say(D, F.length ? `내가 보기엔 ${F.slice(0, 2).map(x => x[0]).join(' 느낌이랑 ')} 느낌이야. "${F[0][1].slice(0, 3).map(x => x.trim()).join('", "')}" 같은 말이 나오거든.` : '어떤 느낌인지는 잘 모르겠어. 너는 어떻게 느꼈어?'); }
  if (on && /(끝|마지막|결말)(은|이|에|에는|엔|부분)?.*(어떻|뭐|무슨|알려|나|돼|됐)/.test(b)) { const L = D.lines.slice(-2); return say(D, join(L), L); } if (on && /^(.*)?(처음|시작|첫)(은|이|에|에는|부분|문장)?.*(어떻|뭐|무슨|알려|나)/.test(b)) { const L = D.lines.slice(0, 2); return say(D, join(L), L); }
  if (cur && ctx.at !== undefined && /^(그 ?다음|그러고|그래서|그리고|그 ?뒤|그 ?후)(에|은|엔|에는|에 ?는)? ?(나서|어떻게|무슨|뭐|뭘|계속)?.*$/.test(b) && b.split(' ').length < 6) { const L = cur.lines.slice(ctx.at + 1, ctx.at + 3); return L.length ? say(cur, join(L), L) : say(cur, '거기서 끝나. 그다음 이야기는 글에 없어!'); }
  if (on && /전체|전부 ?(보여|읽어)|원문/.test(b)) return { say: '원래 글은 지식장에서 글 제목을 누르면 볼 수 있어.', used: [], doc: D.id };
  if (m = b.match(/^(.+?)(?:에 대해서?|은|는|이|가|을|를)? ?(?:알려 ?줘|말해 ?줘|설명해 ?줘|어때|뭐야)$/)) for (const d of named ? [named] : Ds.slice().reverse()) { const S = uniq(d.lines.map(l => l.sec).filter(Boolean)).find(s => m[1].split(' ').some(w => squash(split(w)[0]) === squash(s)) && (named || d === cur || m[1].split(' ').length === 1)); if (S) { const L = d.lines.filter(l => l.sec === S).slice(0, 4); return say(d, join(L), L); } }
  return null;
}
/* 글 내용에 대한 질문 → { say, used, doc, cov, own } */
function docAsk(T, q, ctx) {
  const Ds = T.docs || []; if (!Ds.length) return null; const b = bare(q), sq = squash(b); let best = null;
  for (const D of Ds) { const r = seek(T, D, q); if (!r) continue; r.D = D; r.v = r.cov + (D.id === ctx?.doc ? .12 : 0) + (squash(D.title).length > 1 && sq.includes(squash(D.title)) ? .15 : 0); if (!best || r.v >= best.v) best = r; }
  const f = parse(b), s = f && head(f.s), own = s ? Ds.slice().sort((x, y) => (y.id === ctx?.doc) - (x.id === ctx?.doc)).find(d => d.subs.has(s)) : null, fresh = own && !T.byKey.get(T.key(s))?.some(i => !i.doc);
  if (own && /(은|는|이|가)? ?(누구|뭐)(야|지|니|인지|이야)?( 알아)?$/.test(b) && b.split(' ').length < 4) { const A = own.lines.filter(l => l.s && head(l.s) === s && !l.talk), c = A.filter(l => /(이었다|였다|이다)$/.test(l.b)), L = uniq([...c.slice(0, 1), ...A.slice(0, 2)]).slice(0, 2); if (L.length && (fresh || own.id === ctx?.doc)) return { ...say(own, join(L), L), s, cov: 1, own: true }; }
  if (s && !fresh && T.byKey.has(T.key(f.s)) && /^\S+ (뭐|누구)(야|지|니|인지|이야)?$/.test(b)) return null;
  const why = /(^| )왜( |$)/.test(b), no = { ...say(own || best?.D || Ds[Ds.length - 1], '그건 읽은 글에 안 나와 있어서 몰라.'), cov: 0, miss: true, own: !!fresh, tag: undefined, s: s || undefined };
  if (!best || best.cov < .5) return fresh ? no : null; const { l, D, p, cov } = best, wh = /(^| )(누가|누구|어디|언제|뭐|뭘|무엇|무슨|어떤|어떻게|왜|몇|얼마|며칠|어느)/.test(b);
  if (wh && p === null) return fresh || cov > .55 && D.id === ctx?.doc ? { ...no, own: true } : null; let L = [l], text;
  if (why && l.ask) { L = D.lines.slice(l.i + 1, l.i + 5); return { ...say(D, join(L), L), cov, own: true, s: l.s }; }
  if (why) { const n = D.lines[l.i + 1], P = D.lines[l.i - 1], in1 = /(아서|어서|해서|라서|워서|려서|와서|니까|때문|덕분|하여|기 위해|[을를] 보고 |(으로|로) (\S+ )?(변|바뀌|가득))/.test(l.b); if (!in1 && n && /(때문이|덕분이|까닭이|이유)/.test(n.b)) L = [n]; else if (!in1 && n && /^(왜냐하면)/.test(n.b)) L = [n]; else if (!in1) return { ...say(D, `${/[.!?"”]$/.test(fmt(l)) ? fmt(l) : fmt(l) + '.'} 그런데 이유는 글에 안 나와 있어.`, L), cov, own: true, s: l.s }; text = join(L); }
  else if (!wh) { const neg = x => /(않|못|없|아니)/.test(x), full = best.hit === best.n && cov > .85; if (!full) return fresh ? no : cov > .8 ? null : null; text = neg(l.b) === neg(b) ? `응! ${join(L)}` : `아니, ${join(L)}`; }
  else text = p && squash(fmt(l)) !== squash(p) && !/뭐라고/.test(b) && p.length < 40 && !/뭐(야|지|니)$/.test(b) && !(/(어떤|무슨|언제)/.test(b) && fmt(l).startsWith(p)) ? `${/^".*"$/.test(p) ? p : ya(p)}! ${join(L)}` : join(L);
  return { ...say(D, text, L), cov, own: !!fresh || cov > .8 && D.id === ctx?.doc, s: l.s && head(l.s) };
}

/* 티코의 뇌에 붙이기: 기록을 불러올 때마다 글을 읽어 사실과 줄로 만든다 (같은 글은 한 번만 읽는다) */
const cache = new Map();
Tico.prototype.readDocs = function (recs) {
  const G = new Map(); for (const r of recs) if (r.k === 'doc') { if (!G.has(r.g)) G.set(r.g, []); G.get(r.g).push(r); } const docs = [];
  for (const [g, ps] of G) { ps.sort((a, b) => a.i - b.i); const key = g + '|' + ps.map(p => p.id + p.text.length).join() + ps[0].title; let d = cache.get(key); if (!d) { d = read(this, ps[0].title, ps.map(p => p.text).join('')); if (!d) continue; if (cache.size > 80) cache.delete(cache.keys().next().value); cache.set(key, d); } docs.push({ ...d, id: g, rec: ps[0], t: ps[0].t }); }
  return docs.sort((a, b) => a.t - b.t);
};
Tico.prototype.lineOf = function (id) { const m = String(id).match(/^([^.]+)\.(\d+)(\.\d+)?$/), d = m && this.docs?.find(x => x.id === m[1]), l = d?.lines[m[2]]; return l ? { id, k: 'fact', text: l.text, rec: d.rec, f: null } : null; };
/* 붙여넣은 글 → 저장할 조각들 */
function pack(T, raw, g) { const text = tidyText(raw).slice(0, LONG), d = read(T, '', text); if (!d) return null; const parts = []; for (let i = 0, n = 0; i < text.length; n++) { let e = Math.min(text.length, i + PART); if (e < text.length) { const c = text.lastIndexOf('\n', e); if (c > i + PART / 2) e = c + 1; } parts.push({ k: 'doc', g, i: n, title: d.title, text: text.slice(i, e) }); i = e; } return { d, parts }; }
const report = d => { return `"${d.title}"${d.title.endsWith(d.kind) ? '' : ' ' + d.kind} 잘 읽었어! 문장 ${d.lines.length}개를 읽고 ${d.facts.length ? `사실 ${d.facts.length}가지를 외웠어.` : '내용을 기억해 뒀어.'}${d.cast.length ? ` ${d.cast.slice(0, 4).join(', ')}${tail(d.cast.slice(0, 4).pop()) ? '이' : '가'} 나오더라.` : ''} 질문 탭에서 물어봐!`; };
const hints = d => d.kind === '시' ? ['이 시는 무슨 내용이야?', '이 시는 어떤 느낌이야?'] : d.kind === '이야기' ? ['이 이야기 요약해줘', '누가 나와?', '결말은 어떻게 돼?'] : ['이 글 요약해줘', ...(d.ent ? [`${eun(d.ent)} 뭐야?`] : [])];
const out = { read, isText, pack, summary, command, docAsk, soft, report, hints, tidyText, LONG }; if (node) module.exports = out; else root.TicoRead = out;
})(globalThis);
