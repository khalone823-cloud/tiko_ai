'use strict';
{
const $ = i => document.getElementById(i), el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => b.toString(16).padStart(2, '0')).join('');
let key = get('tico.key'); if (!key) put('tico.key', key = rand());
let ws, want = null, S = null, tries = 0, timer, pend = null, friend = false, edit = null, tab = 'chat', lit = [], map = [];
const recs = new Map(), CK = c => 'tico.room.' + c;

/* ---- 연결 ---- */
const send = m => { if (ws?.readyState === 1) { ws.send(JSON.stringify(m)); return true; } toast('서버와 다시 연결하는 중이야. 잠깐만!'); return false; };
function connect(first) {
  clearTimeout(timer); if (ws) { ws.onclose = ws.onmessage = null; ws.close(); }
  $('work').textContent = tries ? '서버를 깨우는 중… 1분쯤 걸릴 수 있어.' : '들어가는 중…';
  const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  w.onopen = () => { const c = want.t === 'join' && get(CK(want.code)); w.send(JSON.stringify({ ...want, name: $('name').value, key, ...(c && !c.durable ? { cache: c } : {}) })); };
  w.onmessage = e => { const m = JSON.parse(e.data); on[m.t]?.(m); };
  w.onclose = () => { if (!want) return; tries++; $('work').textContent = '연결이 끊겼어. 다시 들어가는 중…'; timer = setTimeout(connect, Math.min(10000, 700 * tries)); };
}
function enter(m) { $('err').textContent = ''; const n = $('name').value.trim(); if (!n) { $('err').textContent = '별명부터 적어 줘.'; return $('name').focus(); } put('tico.name', n); want = m; tries = 0; connect(); }
function leave(text) { want = null; clearTimeout(timer); if (ws) { ws.onclose = null; ws.close(); } S = null; history.replaceState(null, '', location.pathname); recs.clear(); map = []; draw(); $('who').replaceChildren(); $('work').textContent = ''; $('nk').textContent = 0; $('sc').textContent = '–'; $('tico').classList.remove('think'); lobby(text); }
const on = {
  welcome(m) {
    S = m; tries = 0; want = { t: 'join', code: m.code }; history.replaceState(null, '', '#' + m.code);
    recs.clear(); for (const r of [...m.seeds.map(s => ({ ...s, seed: 1 })), ...m.recs]) recs.set(r.id, r);
    $('log').replaceChildren(); m.log.forEach(show); asks(m.asks); setPend(null); keep();
    $('rn').textContent = m.name; $('copy').textContent = `${m.code} 초대하기`; $('roomline').hidden = false; $('lobby').hidden = true; document.querySelector('nav').hidden = false; $('wipe').hidden = m.host !== m.you;
    $('where').textContent = m.durable ? '지식은 서버에 저장돼 있어.' : '서버가 다시 켜지면 지식이 지워질 수 있어. 그때는 교실에 왔던 친구의 브라우저에 남은 사본으로 되살려. 중요한 지식은 뇌 저장하기로 파일을 남겨 줘.';
    if (!m.log.length) show({ who: 'tico', text: `안녕! 여기는 "${m.name}"이야.\n"고양이는 동물이야"처럼 말하면 외우고, 물어보면 배운 걸 이어서 생각해 대답할게. 친구를 부르려면 위의 초대하기를 눌러 줘.` });
    go(tab); $('work').textContent = '';
  },
  err(m) { if (m.gone) { try { localStorage.removeItem(CK(m.gone)); } catch {} } leave(m.text); },
  bye(m) { leave(m.text); },
  say(m) { show(m.m); },
  acted(m) { document.querySelector(`.acts[data-id="${CSS.escape(m.id)}"]`)?.remove(); },
  recs(m) { m.del.forEach(i => recs.delete(i)); m.set.forEach(r => recs.set(r.id, r)); keep(); if (tab === 'book') book(); },
  asks(m) { asks(m.asks); },
  people(m) { $('who').replaceChildren(...m.people.map(p => { const i = el('i'); i.style.background = color(p.id); return el('span', { className: p.on ? '' : 'off', title: p.on ? '지금 교실에 있어' : '지금은 없어' }, i, `${p.name || '친구'}${S && p.id === S.host ? ' (방장)' : ''} ${p.count}개`); })); },
  brain(m) { $('tico').classList.toggle('think', m.think); if (m.think) $('work').textContent = '머릿속을 정리하는 중…'; else { $('work').textContent = '학습 끝! 물어봐.'; $('sc').textContent = m.score === null ? '–' : m.score + '%'; } if (m.map) { map = m.map; draw(); } },
  mood(m) { const c = $('tico').classList; c.remove('happy', 'huh'); void $('tico').getBoundingClientRect(); c.add(m.mood); glow(m.ids); },
  pend(m) { setPend(m.q); if (m.q) { go('chat'); setTo(false); $('msg').focus(); } },
  note(m) { toast(m.text, m.undo && (() => send({ t: 'undo' }))); },
};
let kt; function keep() { clearTimeout(kt); kt = setTimeout(() => { if (!S) return; const r = [...recs.values()].filter(x => !x.seed); put(CK(S.code), { name: S.name, host: S.host, durable: S.durable, at: Math.max(1, ...r.map(x => x.t)), recs: r, seen: Date.now() }); }, 500); }

/* ---- 입구 ---- */
function lobby(text) {
  for (const i of ['chat', 'teach', 'book', 'bar', 'roomline']) $(i).hidden = true; document.querySelector('nav').hidden = true; $('lobby').hidden = false; $('err').textContent = text || '';
  const past = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('tico.room.')) { const c = get(k); if (c) past.push([k.slice(10), c]); } } } catch {}
  past.sort((a, b) => (b[1].seen || 0) - (a[1].seen || 0)); $('pastbox').hidden = !past.length;
  $('past').replaceChildren(...past.slice(0, 8).map(([c, d]) => el('button', { type: 'button', textContent: `${d.name} (${c})`, onclick() { enter({ t: 'join', code: c }); } })));
}
$('jf').onsubmit = e => { e.preventDefault(); enter({ t: 'join', code: $('code').value.trim().toUpperCase() }); };
$('cf').onsubmit = e => { e.preventDefault(); enter({ t: 'create', room: $('title').value }); };
$('out').onclick = () => leave();
$('copy').onclick = async () => { const u = `${location.origin}/#${S.code}`; try { await navigator.clipboard.writeText(u); toast('초대 링크를 복사했어. 친구에게 보내 줘!'); } catch { toast(u); } };

/* ---- 구슬 ---- */
const COL = ['#ec4a2f', '#1f9e8f', '#2f6fd6', '#ff8a1c', '#e8609a', '#7a4b2a', '#5aa832', '#12b5e5', '#8a8f98', '#b5179e'], NS = 'http://www.w3.org/2000/svg', nodes = new Map();
const color = id => id ? COL[parseInt(id.slice(0, 6), 16) % COL.length] : '#fff6d8';
const line = r => r.k === 'qa' ? `${r.q} → ${r.a}` : r.k === 'alias' ? `${r.a} = ${r.b}` : r.text;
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
  $('nk').textContent = known().length; glow(lit);
}
function known(all) { const hid = new Set([...recs.values()].filter(r => r.k === 'hide').map(r => r.ref)); return [...recs.values()].filter(r => (r.k === 'fact' || r.k === 'qa' || all && r.k === 'alias') && !hid.has(r.id)); }
function glow(ids) { lit = ids; $('dots').classList.toggle('dim', lit.some(i => nodes.has(i))); for (const [id, g] of nodes) g.classList.toggle('lit', lit.includes(id)); }

/* ---- 대화 ---- */
function show(m) {
  const me = S && m.who === S.you, d = el('div', { className: 'm' + (me ? ' me' + (m.friend ? ' fr' : '') : m.who !== 'tico' ? ' pal' : '') });
  if (!me && m.who !== 'tico') d.append(el('p', { className: 'by', textContent: m.friend ? `${m.n}, 친구들에게` : m.n })); d.append(el('p', { textContent: m.text }));
  if (m.steps?.length) d.append(el('ol', { style: 'margin:8px 0 0' }, ...m.steps.map(s => el('li', { textContent: s }))));
  if (m.acts?.length) { const a = el('div', { className: 'acts' }, ...m.acts.map(x => el('button', { type: 'button', textContent: x.l, onclick() { send({ t: 'act', id: m.id, i: x.i }); } }))); a.dataset.id = m.id; d.append(a); }
  const c = $('chat'), low = me || c.scrollHeight - c.scrollTop - c.clientHeight < 140; $('log').append(d); while ($('log').children.length > 200) $('log').firstChild.remove(); if (low) c.scrollTop = 1e9;
}
function setPend(q) { pend = q; $('pend').hidden = !q; $('pend').firstChild.textContent = q ? `"${q}"의 답을 기다리는 중` : ''; hint(); }
function setTo(f) { friend = f; $('to').textContent = f ? '친구에게' : '티코에게'; $('to').setAttribute('aria-pressed', f); hint(); }
const hint = () => { $('msg').placeholder = friend ? '친구들에게 말하기' : pend ? '답을 적어 줘' : '가르치거나 물어보기'; };
$('to').onclick = () => { setTo(!friend); $('msg').focus(); };
$('f').onsubmit = e => { e.preventDefault(); const text = $('msg').value; if (text.trim() && send({ t: 'say', text, friend })) $('msg').value = ''; $('msg').focus(); };
$('pendx').onclick = () => send({ t: 'cancel' });
['고래는 새끼를 낳아?', '한국 수도는 어디야?', '펭귄은 날 수 있어?', '포유류는 뭐가 있어?', '뭐 알아?'].forEach(text => $('tips').append(el('button', { type: 'button', textContent: text, onclick() { send({ t: 'say', text }); } })));

/* ---- 한꺼번에 가르치기 ---- */
function asks(a) { $('askbox').hidden = !a.length; $('asks').replaceChildren(...a.slice().reverse().map(x => el('li', {}, el('span', { textContent: `${x.q}? (${x.n})` }), el('button', { textContent: '답 가르치기', onclick() { $('qq').value = x.q; $('qans').focus(); } })))); }
$('bulk').oninput = () => { $('bgo').disabled = !$('bulk').value.trim(); };
$('bgo').onclick = () => { if ($('bulk').value.length > 100000) return toast('글이 너무 길어. 10만 자보다 짧게 나눠 줘.'); if (send({ t: 'bulk', text: $('bulk').value })) { $('bulk').value = ''; $('bgo').disabled = true; } };
$('bfile').onclick = () => $('file1').click();
$('file1').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 2e6) return toast('파일이 너무 커. 작게 나눠 줘.'); let t = await f.text();
  if (/\.json$/i.test(f.name)) try { t = JSON.parse(t).recs.filter(r => ['fact', 'qa', 'alias'].includes(r.k)).map(r => r.k === 'qa' ? `${r.q} | ${r.a}` : r.k === 'alias' ? `${r.a}=${r.b}` : r.text).join('\n'); } catch { return toast('티코의 뇌 파일이 아닌 것 같아.'); }
  $('bulk').value = t; $('bulk').oninput();
};
$('qaf').onsubmit = e => { e.preventDefault(); const q = $('qq').value.trim(), a = $('qans').value.trim(); if (!q || !a) return toast('질문과 답을 둘 다 적어 줘.'); if (send({ t: 'qa', q, a })) { $('qq').value = $('qans').value = ''; go('chat'); } };

/* ---- 지식장 ---- */
let tt; function toast(t, undo) { $('toast').firstChild.textContent = t; const b = $('toast').lastChild; b.hidden = !undo; b.onclick = () => { $('toast').hidden = true; undo(); }; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, 7000); }
function book() {
  const inp = $('list').querySelector('input'); if (edit && inp && inp === document.activeElement) return;
  const q = $('find').value.trim().toLowerCase(), rows = known(true).filter(r => (line(r) + ' ' + (r.n || '')).toLowerCase().includes(q)).reverse(), host = S.host === S.you;
  $('list').replaceChildren(...rows.slice(0, 200).map(r => {
    if (edit === r.id) { const i = el('input', { value: r.k === 'qa' ? `${r.q} | ${r.a}` : line(r) }); i.setAttribute('aria-label', '지식 고치기'); setTimeout(() => i.focus()); return el('li', {}, el('form', { style: 'display:flex;gap:6px;flex:1', onsubmit(e) { e.preventDefault(); if (send({ t: 'edit', id: r.id, text: i.value })) { edit = null; i.blur(); book(); } } }, i, el('button', { className: 'go', textContent: '저장' }))); }
    return el('li', {}, el('div', { className: 't' }, line(r), el('small', { textContent: r.seed ? '처음부터 넣어 둔 예시' : `${r.n || '친구'}, ${new Date(r.t).toLocaleDateString('ko')}` })), ...(host || !r.seed && r.by === S.you ? [el('button', { textContent: '고치기', onclick() { edit = r.id; book(); } }), el('button', { textContent: '잊기', onclick() { send({ t: 'del', id: r.id }); } })] : []));
  }));
  $('more').textContent = !rows.length ? (q ? '찾는 지식이 없어.' : '머릿속이 비었어. 대화에서 하나 가르쳐 줘.') : rows.length > 200 ? `${rows.length}개 중 200개만 보여 줘. 찾기를 써 봐.` : '';
}
$('find').oninput = () => { edit = null; book(); };
$('exp').onclick = () => { const u = URL.createObjectURL(new Blob([JSON.stringify({ tico: 1, recs: [...recs.values()].filter(r => !r.seed).map(({ by, n, ...r }) => r) }, null, 1)], { type: 'application/json' })), a = el('a', { href: u, download: 'tico-brain.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
let sure; $('wipe').onclick = () => { if (!sure) { $('wipe').textContent = '정말? 한 번 더 누르면 모두 잊어'; sure = setTimeout(() => { sure = 0; $('wipe').textContent = '모두 잊게 하기'; }, 4000); return; } clearTimeout(sure); sure = 0; $('wipe').textContent = '모두 잊게 하기'; send({ t: 'wipe' }); };

function go(v) { tab = v; for (const x of ['chat', 'teach', 'book']) $(x).hidden = x !== v; $('bar').hidden = v !== 'chat'; document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v)); if (v === 'book') { edit = null; book(); } if (v === 'chat') $('chat').scrollTop = 1e9; }
document.querySelectorAll('nav button').forEach(b => { b.onclick = () => go(b.dataset.v); });

$('name').value = get('tico.name', ''); lobby();
const c0 = location.hash.slice(1).toUpperCase(); if (/^[2-9A-Z]{5}$/.test(c0)) { $('code').value = c0; if ($('name').value) enter({ t: 'join', code: c0 }); else $('name').focus(); }
}
