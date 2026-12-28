'use strict';
{
const $ = i => document.getElementById(i), el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => b.toString(16).padStart(2, '0')).join('');
let key = get('tico.key'); if (!key) put('tico.key', key = rand());
let love = [0, 0], trying = '', gone = [], ws, want = false, S = null, tries = 0, timer, pend = null, panel = false, unread = { teach: 0, ask: 0, talk: 0 }, hidden = new Set(), draft = {}, edit = null, tab = get('tico.tab', 'teach'), lit = [], map = [];
const recs = new Map(), CK = 'tico.brain';

/* ---- 연결 ---- */
const send = m => { if (ws?.readyState === 1) { ws.send(JSON.stringify(m)); return true; } toast('서버와 다시 연결하는 중이야. 잠깐만!'); return false; };
function connect() {
  clearTimeout(timer); if (ws) { ws.onclose = ws.onmessage = null; ws.close(); }
  $('work').textContent = tries ? '서버를 깨우는 중… 1분쯤 걸릴 수 있어.' : '들어가는 중…';
  const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  w.onopen = () => { const c = get(CK); w.send(JSON.stringify({ t: 'join', name: $('name').value, key, admin: get('tico.admin', ''), ...(c && !c.durable ? { cache: c } : {}) })); };
  w.onmessage = e => { const m = JSON.parse(e.data); on[m.t]?.(m); };
  w.onclose = () => { if (!want) return; tries++; $('work').textContent = '연결이 끊겼어. 다시 들어가는 중…'; timer = setTimeout(connect, Math.min(10000, 700 * tries)); };
}
function enter() { $('err').textContent = ''; const n = $('name').value.trim(); if (!n) { $('err').textContent = '별명부터 적어 줘.'; return $('name').focus(); } put('tico.name', n); want = true; tries = 0; connect(); }
function leave(text) { want = false; clearTimeout(timer); if (ws) { ws.onclose = null; ws.close(); } S = null; recs.clear(); map = []; draw(); $('who').replaceChildren(); $('work').textContent = ''; $('nk').textContent = 0; $('sc').textContent = '–'; busyFace(false); lobby(text); }
const on = {
  welcome(m) {
    S = m; tries = 0; gone = m.gone;
    recs.clear(); for (const r of [...m.seeds.map(s => ({ ...s, seed: 1 })), ...m.recs]) recs.set(r.id, r);
    document.querySelectorAll('.log').forEach(l => l.replaceChildren()); m.log.forEach(x => show(x, true)); asks(m.asks); setPend(null); keep();
    $('roomline').hidden = $('care').hidden = false; $('lobby').hidden = true; document.querySelector('nav').hidden = false;
    $('where').textContent = m.durable ? '지식은 서버에 저장돼 있어.' : '서버가 다시 켜지면 지식이 지워질 수 있어. 그때는 전에 왔던 친구의 브라우저에 남은 사본으로 되살려. 중요한 지식은 뇌 저장하기로 파일을 남겨 줘.';
    empty(); playShow(null); playRank(m.rank, m.you); love = m.love; count(...love);
    go(tab); boss(); $('work').textContent = '';
  },
  err(m) { leave(m.text); },
  admin() { S.admin = true; put('tico.admin', trying); boss(); toast('관리자로 확인했어. 이제 모든 지식을 고칠 수 있어.'); },
  bye(m) { leave(m.text); },
  say({ m }) {
    if (m.who === 'tico') typing(m.ch, false); show(m); const d = dots[m.ch]; if (d) d.parentNode.append(d);
    if (m.who !== S.you && !hidden.has(m.who) && (m.ch !== tab || document.hidden) && m.ch === 'talk') { unread.talk++; badge(); }
  },
  typing(m) { typing(m.ch, true); },
  rubbed(m) { document.querySelector(`.m[data-id="${CSS.escape(m.id)}"]`)?.remove(); empty(); },
  go(m) { go(m.tab); },
  play(m) { playShow(m.s); if (tab === 'play') { bar(); if (!m.s.over) $('msg').focus(); } },
  rank(m) { playRank(m.rank); },
  love(m) { love = m.love; cared(m.k, m.line, m.who === S.you ? '' : `${m.n}, ${m.k === 'pet' ? '쓰다듬는 중' : '칭찬하는 중'}`, ...love); keep(); },
  acted(m) { document.querySelector(`.acts[data-id="${CSS.escape(m.id)}"]`)?.remove(); },
  recs(m) { m.del.forEach(i => { recs.delete(i); gone = [...gone.filter(x => x !== i), i].slice(-1000); }); m.set.forEach(r => { gone = gone.filter(x => x !== r.id); }); m.set.forEach(r => recs.set(r.id, r)); keep(); if (tab === 'book') book(); },
  asks(m) { asks(m.asks); },
  people(m) { $('who').replaceChildren(...m.people.map(p => { const i = el('i'); i.style.background = color(p.id); return el('span', { className: p.on ? '' : 'off', title: p.on ? '지금 함께 있어' : '지금은 없어' }, i, `${p.name || '친구'}${p.admin ? ' (관리자)' : ''} ${p.count}개`); })); },
  brain(m) { if (m.n !== undefined) total = m.n; busyFace(m.think); if (m.think) $('work').textContent = '머릿속을 정리하는 중…'; else { $('work').textContent = '학습 끝! 물어봐.'; $('sc').textContent = m.score === null ? '–' : m.score + '%'; } if (m.map) { map = m.map; draw(); } },
  mood(m) { const c = $('tico').classList; c.remove('happy', 'huh'); void $('tico').getBoundingClientRect(); c.add(m.mood); glow(m.ids); },
  pend(m) { setPend(m.q); if (m.q) { panel = false; go('teach'); $('msg').focus(); } },
  note(m) { toast(m.text, m.undo && (() => send({ t: 'undo' }))); },
};
let bt,b0=0;function busyFace(on){const c=$('tico').classList;clearTimeout(bt);if(on){if(!c.contains('think')){b0=Date.now();c.add('think')}}else bt=setTimeout(()=>c.remove('think'),Math.max(0,1100-Date.now()+b0))}
let kt; function keep() { clearTimeout(kt); kt = setTimeout(() => { if (!S) return; put(CK, { durable: S.durable, love, gone, recs: [...recs.values()].filter(x => !x.seed) }); }, 500); }

/* ---- 입구 ---- */
function lobby(text) { $('care').hidden = true; for (const i of ['teach', 'ask', 'play', 'talk', 'lesson', 'book', 'bar', 'roomline']) $(i).hidden = true; document.querySelector('nav').hidden = true; $('lobby').hidden = false; $('err').textContent = text || ''; }
$('jf').onsubmit = e => { e.preventDefault(); enter(); };
$('out').onclick = () => leave();
$('copy').onclick = async () => { const u = location.origin + '/'; try { await navigator.clipboard.writeText(u); toast('주소를 복사했어. 친구에게 보내 줘!'); } catch { toast(u); } };
$('af').onsubmit = e => { e.preventDefault(); const v = $('akey').value; if (v && send({ t: 'admin', key: v })) { trying = v; $('akey').value = ''; } };
function boss() { $('wipe').hidden = !S.admin; $('adm').hidden = S.admin; if (tab === 'book') book(); }

/* ---- 쓰다듬기 · 칭찬하기 ---- */
let bubT; function bubble(text, by) {
  const b = $('bub'), r = $('tico').getBoundingClientRect(), s = $('stage').getBoundingClientRect(), wide = s.width > 0 && r.width > 200; b.replaceChildren(el('span', { textContent: text }), ...(by ? [el('small', { textContent: by })] : [])); b.hidden = false; b.className = wide ? 'up' : 'side';
  b.style.left = (wide ? r.left - s.left + r.width / 2 : r.right - s.left - 4) + 'px'; b.style.top = (wide ? r.top - s.top + r.height * .02 : r.top - s.top + 6) + 'px'; clearTimeout(bubT); bubT = setTimeout(() => { b.hidden = true; }, 3200);
}
function hearts(n) { for (let i = 0; i < n; i++) { const h = document.createElementNS('http://www.w3.org/2000/svg', 'path'); h.setAttribute('d', 'M0 6C-9-3-7-11-1-9q1 1 1 2 0-1 1-2C7-11 9-3 0 6z'); h.setAttribute('class', 'heart'); h.style.setProperty('--x', 95 + Math.random() * 170 + 'px'); h.style.setProperty('--y', 90 + Math.random() * 60 + 'px'); h.style.animationDelay = i * .09 + 's'; $('hearts').append(h); setTimeout(() => h.remove(), 1500 + i * 90); } }
let petT = 0, stroke = null;
function pet() { const n = Date.now(); if (n - petT < 1300) return; petT = n; care('pet'); }
$('petb').onclick = pet; $('prab').onclick = () => care('praise');
$('bot').onpointerdown = e => { stroke = { x: e.clientX, y: e.clientY, d: 0 }; try { $('bot').setPointerCapture(e.pointerId); } catch {} };
$('bot').onpointermove = e => { if (!stroke) return; const dx = e.clientX - stroke.x; stroke.d += Math.hypot(dx, e.clientY - stroke.y); stroke.x = e.clientX; stroke.y = e.clientY; $('lean').style.transform = `rotate(${Math.max(-5, Math.min(5, dx * .7))}deg)`; const w = $('bot').getBoundingClientRect().width; if (stroke.d > w * .7) { stroke.d = 0; pet(); } };
$('bot').onpointerup = $('bot').onpointercancel = () => { stroke = null; $('lean').style.transform = ''; };
function cared(k, line, by, p, r) { mood('happy'); hearts(k === 'pet' ? 5 : 8); bubble(line, by); count(p, r); }
function count(p, r) { $('lovn').textContent = `쓰담 ${p}번, 칭찬 ${r}번`; }

const mood = m => on.mood({ mood: m, ids: lit });
function care(k) { send({ t: 'love', k }); }

/* ---- 구슬 ---- */
const COL = ['#ec4a2f', '#1f9e8f', '#2f6fd6', '#ff8a1c', '#e8609a', '#7a4b2a', '#5aa832', '#12b5e5', '#8a8f98', '#b5179e'], NS = 'http://www.w3.org/2000/svg', nodes = new Map();
const color = id => id ? COL[parseInt(id.slice(0, 6), 16) % COL.length] : '#fff6d8';
let total; const line = r => r.k === 'doc' ? r.title : r.k === 'qa' ? `${r.q} → ${r.a}` : r.k === 'alias' ? `${r.a} = ${r.b}` : r.text;
function draw() {
  const M = map, R = Math.max(4, Math.min(12, 115 / Math.sqrt(M.length || 1))), P = M.map(([, a, b], i) => { let x = a, y = b, c = Math.max(Math.abs(x), Math.abs(y)); if (c < .02) { x = Math.sin(i); y = Math.cos(i); c = 1; } const h = 128 + Math.min(1, c) * 38, q = Math.max(Math.abs(x), Math.abs(y)); return [x / q * h, y / q * h]; });
  const lo = 117 + R, hi = 178 - R;
  for (let k = 0; k < 60; k++) {
    for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) { let x = P[i][0] - P[j][0], y = P[i][1] - P[j][1], d = Math.hypot(x, y); const m = R * 2.15; if (d < m) { if (d < .5) { x = Math.sin(i); y = Math.cos(i); d = 1; } const f = (m - d) / d / 2; P[i][0] += x * f; P[i][1] += y * f; P[j][0] -= x * f; P[j][1] -= y * f; } }
    for (const p of P) { const a = Math.abs(p[0]) > Math.abs(p[1]) ? 0 : 1; if (Math.abs(p[a]) < lo) p[a] = p[a] < 0 ? -lo : lo; for (const n of [0, 1]) p[n] = Math.max(-hi, Math.min(hi, p[n])); }
  }
  const live = new Set(M.map(p => p[0])); for (const [id, g] of nodes) if (!live.has(id)) { g.remove(); nodes.delete(id); }
  M.forEach(([id], i) => {
    let g = nodes.get(id); if (!g) { g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'dot'); g.append(document.createElementNS(NS, 'title'), document.createElementNS(NS, 'circle')); g.style.transform = 'translate(180px,180px)'; nodes.set(id, g); $('dots').append(g); g.getBoundingClientRect(); }
    const r = recs.get(id); g.firstChild.textContent = r ? line(r) + (r.n ? ` (${r.n})` : '') : ''; g.lastChild.setAttribute('r', R); g.lastChild.setAttribute('fill', color(r?.by)); g.style.transform = `translate(${(180 + P[i][0]).toFixed(1)}px,${(180 + P[i][1]).toFixed(1)}px)`;
  });
  $('nk').textContent = total ?? known().length; glow(lit);
}
function known(all) { const hid = new Set([...recs.values()].filter(r => r.k === 'hide').map(r => r.ref)); return [...recs.values()].filter(r => (r.k === 'fact' || r.k === 'qa' || all && (r.k === 'alias' || r.k === 'doc' && !r.i)) && !hid.has(r.id) && !(r.seed && hid.has('*'))); }
function glow(ids) { lit = ids; $('dots').classList.toggle('dim', lit.some(i => nodes.has(i))); for (const [id, g] of nodes) g.classList.toggle('lit', lit.includes(id)); }

/* ---- 대화: 교육 · 질문 · 채팅 ---- */
const TAB = {
  teach: { hint: () => pend ? '답을 적어 줘' : '예: 고양이는 동물이야', none: '티코에게 새로운 걸 가르쳐 줘!\n"고양이는 동물이야"처럼 말하면 바로 외워.\n소설, 시, 백과 글을 통째로 붙여넣어도 알아서 읽어.' },
  ask: { hint: () => '무엇이든 물어봐', none: '티코에게 물어봐!\n배운 걸 이어서 생각하고, 이야기도 지어 줘.\n모르는 건 위키백과에서 찾아봐. 이때 찾는 말이 위키백과로 가.', tips: ['너는 누구야?', '바다에 사는 동물은 뭐야?', '고래는 왜 새끼를 낳아?', '고래랑 상어는 포유류야?', '인공지능이 뭐야?', '12 곱하기 7은?', '고래 이야기 지어줘', '석영에 대해 글 써줘', '고양이랑 강아지 비교해줘', '뭐 알아?', '오로라 검색해줘', '심심해'] },
  play: { game: true, hint: () => '이을 낱말' },
  talk: { hint: () => '친구들에게 말하기', none: '친구들끼리 이야기하는 곳이야.\n여기서 한 말은 티코가 배우지 않아.' },
};
const box = ch => $(ch).firstElementChild, dots = {}, dt = {};
function typing(ch, on) {
  clearTimeout(dt[ch]); dots[ch]?.remove(); delete dots[ch]; if (!on) return; const v = $(ch), low = v.scrollHeight - v.scrollTop - v.clientHeight < 140;
  dots[ch] = el('div', { className: 'm dots' }, el('p', { textContent: '문장 짓는 중…' })); box(ch).append(dots[ch]); if (low) v.scrollTop = 1e9; dt[ch] = setTimeout(() => typing(ch, false), 20000);
}
function empty() { for (const ch in TAB) { if (TAB[ch].game) continue; const l = box(ch), n = l.querySelector('.none'); if (l.querySelector('.m')) n?.remove(); else if (!n) l.append(el('p', { className: 'none', style: 'white-space:pre-wrap', textContent: TAB[ch].none })); } }
function show(m, old) {
  const ch = TAB[m.ch] && !TAB[m.ch].game ? m.ch : 'ask', me = S && m.who === S.you, pal = !me && m.who !== 'tico', d = el('div', { className: 'm' + (me ? ' me' : pal ? ' pal' : '') }), l = box(ch); if (hidden.has(m.who)) return;
  d.dataset.id = m.id; d.dataset.who = m.who; const when = ch === 'talk' && m.t ? new Date(m.t).toLocaleTimeString('ko', { hour: 'numeric', minute: '2-digit' }) : '';
  if (pal || ch === 'talk') {
    const by = el('p', { className: 'by' }); if (pal) { const i = el('i'); i.style.background = color(m.who); by.append(i, m.n + ' '); } by.append(when);
    if (ch === 'talk' && (me || S.admin)) by.append(el('button', { type: 'button', textContent: '지우기', onclick() { send({ t: 'rub', id: m.id }); } }));
    if (ch === 'talk' && pal) by.append(el('button', { type: 'button', textContent: '이 친구 가리기', onclick() { hidden.add(m.who); document.querySelectorAll('#talk .m').forEach(x => { if (x.dataset.who === m.who) x.remove(); }); empty(); toast(`${m.n}의 말을 가렸어. 새로 들어오면 다시 보여.`); } })); d.append(by);
  }
  d.append(el('p', { textContent: m.text }));
  if (m.tag) d.append(el('p', { className: 'by', textContent: m.tag }));
  if (m.src && /^https:\/\//.test(m.src.url)) d.append(el('p', { className: 'by' }, el('a', { href: m.src.url, target: '_blank', rel: 'noopener noreferrer', textContent: m.src.title })));
  if (m.steps?.length) d.append(el('ol', { style: 'margin:8px 0 0' }, ...m.steps.map(s => el('li', { textContent: s }))));
  if (m.acts?.length) { const a = el('div', { className: 'acts' }, ...m.acts.map(x => el('button', { type: 'button', textContent: x.l, onclick() { send({ t: 'act', id: m.id, i: x.i }); } }))); a.dataset.id = m.id; d.append(a); }
  const v = $(ch), low = me || v.scrollHeight - v.scrollTop - v.clientHeight < 140; l.querySelector('.none')?.remove(); l.append(d); while (l.children.length > 150) l.firstChild.remove(); if (low && !old) v.scrollTop = 1e9;
}
function badge() { for (const ch in unread) { const b = document.querySelector(`nav [data-v=${ch}] b`), n = unread[ch]; b.textContent = n > 99 ? '99+' : n; b.classList.toggle('on', n > 0); } }
function setPend(q) { pend = q; bar(); }
let nask = 0;
function bar() {                                      // 아래 입력칸을 지금 탭에 맞추기
  const T = TAB[tab]; $('bar').hidden = !T || T.game && !playing(); if (!T) return; $('msg').placeholder = T.hint(); $('pend').hidden = !(pend && tab === 'teach'); $('pend').firstChild.textContent = pend ? `"${pend}"의 답을 기다리는 중` : '';
  const btn = (t, f, on) => { const b = el('button', { type: 'button', textContent: t, onclick: f }); if (on !== undefined) b.setAttribute('aria-pressed', on); return b; };
  $('tips').replaceChildren(...(tab === 'teach' ? [btn(panel ? '교육 대화로 돌아가기' : `글·파일로 가르치기${nask ? ` / 궁금한 것 ${nask}개` : ''}`, () => { panel = !panel; go('teach'); }, panel)] : (T.tips || []).map(t => btn(t, () => send({ t: 'say', ch: tab, text: t }))))); $('tips').hidden = !$('tips').children.length;
}
/* 입력칸: 여러 줄도 그대로 붙여넣고, Enter로 보내기 (Shift+Enter는 줄바꿈) */
function grow() { const m = $('msg'); m.style.height = 'auto'; m.style.height = Math.min(150, m.scrollHeight + 4) + 'px'; }
$('msg').oninput = grow; $('msg').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('f').requestSubmit(); } };
$('f').onsubmit = e => { e.preventDefault(); const text = $('msg').value; if (text.length > 100000) return toast('글이 너무 길어. 10만 자보다 짧게 나눠 줘.'); setTimeout(grow); if (panel) { panel = false; go('teach'); } if (tab === 'play') { if (text.trim() && send({ t: 'play', a: 'word', w: text })) $('msg').value = ''; return $('msg').focus(); } if (text.trim() && send({ t: 'say', text, ch: tab })) $('msg').value = ''; $('msg').focus(); };
$('pendx').onclick = () => send({ t: 'cancel' });
document.addEventListener('visibilitychange', () => { if (!document.hidden && unread[tab]) { unread[tab] = 0; badge(); } });

/* ---- 한꺼번에 가르치기 ---- */
function asks(a) { nask = a.length; bar(); $('askp').textContent = a.length ? '아직 아무도 답을 안 가르쳐 준 질문이야.' : '지금은 궁금한 게 없어. 질문 탭에서 티코가 모르는 걸 물어보면 여기에 모여.'; $('asks').replaceChildren(...a.slice().reverse().map(x => el('li', {}, el('span', { textContent: `${x.q}? (${x.n})` }), el('button', { textContent: '답 가르치기', onclick() { $('qq').value = x.q; $('qans').focus(); } })))); }
$('bulk').oninput = () => { $('bgo').disabled = !$('bulk').value.trim(); };
$('bgo').onclick = () => { if ($('bulk').value.length > 100000) return toast('글이 너무 길어. 10만 자보다 짧게 나눠 줘.'); if (send({ t: 'bulk', text: $('bulk').value })) { $('bulk').value = ''; $('bgo').disabled = true; panel = false; go('teach'); } };
$('bfile').onclick = () => $('file1').click();
$('file1').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 2e6) return toast('파일이 너무 커. 작게 나눠 줘.'); let t = await f.text();
  if (/\.json$/i.test(f.name)) try { t = JSON.parse(t).recs.filter(r => ['fact', 'qa', 'alias'].includes(r.k)).map(r => r.k === 'qa' ? `${r.q} | ${r.a}` : r.k === 'alias' ? `${r.a}=${r.b}` : r.text).join('\n'); } catch { return toast('티코의 뇌 파일이 아닌 것 같아.'); }
  $('bulk').value = t; $('bulk').oninput();
};
$('qaf').onsubmit = e => { e.preventDefault(); const q = $('qq').value.trim(), a = $('qans').value.trim(); if (!q || !a) return toast('질문과 답을 둘 다 적어 줘.'); if (send({ t: 'qa', q, a })) { $('qq').value = $('qans').value = ''; panel = false; go('teach'); } };

/* ---- 지식장 ---- */
let tt; function toast(t, undo) { $('toast').firstChild.textContent = t; const b = $('toast').lastChild; b.hidden = !undo; b.onclick = () => { $('toast').hidden = true; undo(); }; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, 7000); }
function book() {
  const inp = $('list').querySelector('input'); if (edit && inp && inp === document.activeElement) return;
  const q = $('find').value.trim().toLowerCase(), rows = known(true).filter(r => (line(r) + ' ' + (r.n || '')).toLowerCase().includes(q)).reverse(), host = S.admin;
  $('list').replaceChildren(...rows.slice(0, 200).map(r => {
    if (edit === r.id) { const i = el('input', { value: r.k === 'qa' ? `${r.q} | ${r.a}` : line(r) }); i.setAttribute('aria-label', '지식 고치기'); setTimeout(() => i.focus()); return el('li', {}, el('form', { style: 'display:flex;gap:6px;flex:1', onsubmit(e) { e.preventDefault(); if (send({ t: 'edit', id: r.id, text: i.value })) { edit = null; i.blur(); book(); } } }, i, el('button', { className: 'go', textContent: '저장' }))); }
    const doc = r.k === 'doc' && [...recs.values()].filter(x => x.k === 'doc' && x.g === r.g).sort((a, b) => a.i - b.i).map(x => x.text).join('');
    return el('li', {}, el('div', { className: 't' }, doc ? el('details', {}, el('summary', { textContent: `"${r.title}" (읽은 글, ${doc.length.toLocaleString('ko')}자)` }), el('pre', { textContent: doc })) : line(r), el('small', { textContent: r.seed ? '처음부터 알던 기본 상식' : `${r.n || '친구'}, ${new Date(r.t).toLocaleDateString('ko')}` })), ...(host || !r.seed && r.by === S.you ? [...(doc ? [] : [el('button', { textContent: '고치기', onclick() { edit = r.id; book(); } })]), el('button', { textContent: '잊기', onclick() { send({ t: 'del', id: r.id }); } })] : []));
  }));
  $('more').textContent = !rows.length ? (q ? '찾는 지식이 없어.' : '머릿속이 비었어. 대화에서 하나 가르쳐 줘.') : rows.length > 200 ? `${rows.length}개 중 200개만 보여 줘. 찾기를 써 봐.` : '';
}
$('find').oninput = () => { edit = null; book(); };
$('exp').onclick = () => { const u = URL.createObjectURL(new Blob([JSON.stringify({ tico: 1, recs: [...recs.values()].filter(r => !r.seed).map(({ by, n, ...r }) => r) }, null, 1)], { type: 'application/json' })), a = el('a', { href: u, download: 'tico-brain.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
let sure; $('wipe').onclick = () => { if (!sure) { $('wipe').textContent = '정말? 한 번 더 누르면 모두 잊어'; sure = setTimeout(() => { sure = 0; $('wipe').textContent = '모두 잊게 하기'; }, 4000); return; } clearTimeout(sure); sure = 0; $('wipe').textContent = '모두 잊게 하기'; send({ t: 'wipe' }); };

function go(v) {
  if (!TAB[v] && v !== 'book') v = 'teach'; if (TAB[tab]) draft[tab] = $('msg').value; const moved = v !== tab; tab = v; put('tico.tab', v); if (moved && TAB[v]) { $('msg').value = draft[v] || ''; setTimeout(grow); }
  const see = v === 'teach' && panel ? 'lesson' : v; for (const x of ['teach', 'ask', 'play', 'talk', 'lesson', 'book']) $(x).hidden = x !== see;
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v)); if (v in unread) { unread[v] = 0; badge(); } bar(); if (v === 'book') { edit = null; book(); } else if (see !== 'lesson' && see !== 'play') $(see).scrollTop = 1e9;
}
document.querySelectorAll('nav button').forEach(b => { b.onclick = () => { panel = false; go(b.dataset.v); }; });

playInit({ send: m => send({ t: 'play', ...m }) }); $('name').value = get('tico.name', ''); lobby();
if ($('name').value) enter();
}
