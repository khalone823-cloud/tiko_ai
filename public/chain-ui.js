/* 끝말잇기 화면. do(요청)을 부르면 playShow(상태)로 답이 온다. 서버 버전과 혼자 버전이 같이 쓴다. */
'use strict';
{
const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
let send, state = null, rank = null, me = null; const box = () => document.getElementById('play');
const css = `#play{display:flex;flex-direction:column;gap:14px}#play[hidden]{display:none}#play h2{margin:0}#play p{margin:0}
.lv{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:10px;max-width:640px}.lv button{padding:12px 14px;text-align:left;border-radius:16px}.lv b{display:block;font-size:19px;margin-bottom:2px}
.next{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:16px;background:var(--soft);border-radius:18px;padding:14px 18px;max-width:640px}.next b{font:400 44px/1 Jua,sans-serif;background:var(--red);color:var(--onred);border-radius:14px;min-width:72px;height:72px;padding:0 12px;display:grid;place-items:center;flex:none;white-space:nowrap}.next p{white-space:pre-wrap}
.chain{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0;padding:0;font-size:17px}.chain li{padding:6px 13px;border-radius:99px;background:var(--soft)}.chain li.i{background:var(--ink);color:var(--bg)}.chain li.new{outline:3px solid var(--red)}.chain em{font-style:normal;font-weight:600;text-decoration:underline;text-underline-offset:4px}
.game{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.rank{margin:0;padding-left:26px;max-width:420px}.rank li{padding:3px 0}.rank b{float:right;font-weight:600}`;
document.head.append(el('style', { textContent: css }));
const LV = [[1, '쉬움', '쉬운 낱말만 쓰고 가끔 까먹어'], [2, '보통', '아는 낱말이 더 많아'], [3, '어려움', '잇기 어려운 말만 골라']];
const levels = () => el('div', { className: 'lv' }, ...LV.map(([n, a, b]) => el('button', { type: 'button', onclick() { send({ a: 'start', lv: n }); } }, el('b', { textContent: a }), b)));
const ranks = () => rank ? el('div', {}, el('h2', { textContent: '최고 기록' }), rank.length ? el('ol', { className: 'rank' }, ...rank.map(r => el('li', {}, `${r.n}${r.id === me ? ' (나)' : ''}`, el('b', { textContent: `${r.best}개` })))) : el('p', { textContent: '아직 기록이 없어. 첫 번째가 되어 봐!' })) : '';
function draw() {
  const b = box(), s = state; if (!s) { b.replaceChildren(el('h2', { textContent: '티코와 끝말잇기' }), el('p', { textContent: '앞 낱말의 마지막 글자로 시작하는 낱말을 말하면 돼. 얼마나 어렵게 할까?' }), levels(), ranks()); return; }
  const btn = (t, m, c) => el('button', { type: 'button', textContent: t, className: c || '', onclick() { send(m); } }), msg = el('div', {}, el('p', { textContent: s.msg })); msg.setAttribute('role', 'status');
  const chain = el('ol', { className: 'chain' }, ...s.log.map((x, i) => el('li', { className: (x.me ? 'i' : '') + (i === s.log.length - 1 ? ' new' : ''), title: x.me ? '내 낱말' : '티코의 낱말' }, ...(i === s.log.length - 1 && !s.over ? [x.w.slice(0, -1), el('em', { textContent: x.w.slice(-1) })] : [x.w]))));
  b.replaceChildren(el('div', { className: 'next' }, el('b', { textContent: s.over ? (s.over === 'win' ? '승리' : '끝') : s.need.join('·') }), msg), ...(s.unknown ? [el('div', { className: 'game' }, btn('진짜 있는 말이야', { a: 'vouch' }, 'go'))] : []), chain,
    el('div', { className: 'game' }, el('span', { textContent: `${s.name}, 내가 이은 낱말 ${s.score}개` }), ...(s.over ? [] : [btn(`힌트 ${s.hints}번 남음`, { a: 'hint' }), btn('항복', { a: 'quit' })])), ...(s.over ? [el('p', { textContent: '한 판 더?' }), levels(), ranks()] : []));
  b.querySelectorAll('button').forEach(x => { if (x.textContent.startsWith('힌트') && !s.hints) x.disabled = true; }); if (!s.over) b.querySelector('.new')?.scrollIntoView({ block: 'nearest' }); else b.scrollTop = 0;
}
window.playInit = o => { send = o.send; draw(); };
window.playShow = s => { state = s; draw(); };
window.playRank = (r, id) => { rank = r; me = id ?? me; if (!state || state.over) draw(); };
window.playing = () => !!state && !state.over;
}
