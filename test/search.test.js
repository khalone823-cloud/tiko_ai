'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { Room } = require('../server/room'), F = require('../server/find'), S = require('../server/search'), { Tico, SEEDS } = require('../server/brain'), T = new Tico(); T.load(SEEDS);
const FULL = '수달은 족제비과에 속하는 포유류이다. 몸길이는 약 70cm이다.\n수달은 1982년에 천연기념물로 지정되었다. 수달은 물고기를 먹는다.', PAGE = { pageid: 7, index: 1, title: '수달', extract: FULL.split('\n')[0], fullurl: 'https://ko.wikipedia.org/wiki/x' };
const wiki = (pages, status = 200) => async u => ({ ok: status === 200, status, json: async () => ({ query: { pages: /generator=search/.test(u) ? pages : pages.map(p => ({ ...p, extract: FULL })) } }) });
const tick = () => new Promise(r => setTimeout(r, 5));
function chat(find) { const got = [], r = new Room('MAIN', { recs: [] }, { save: async () => {}, durable: true }, null); r.study = () => {}; r.touch = () => {}; if (find) r.find = find; const u = { id: '0123456789ab', name: '별이', raw() {}, send: m => { if (m.t === 'say' && m.m.who === 'tico') got.push(m.m); } }; r.users.add(u); return { r, u, got, say: async (t, ch = 'ask') => { got.length = 0; r.hear(u, t, ch); await r.line; await tick(); return got[got.length - 1]; }, tap: async l => { const m = got[got.length - 1], a = m.acts.find(x => x.l.includes(l)); got.length = 0; r.act(u, m.id, a.i); await r.line; await tick(); return got[got.length - 1]; } }; }
test('찾아 달라는 말을 알아듣는다', () => {
  for (const [t, q] of [['고래 검색해줘', '고래'], ['인터넷에서 고래 찾아봐', '고래'], ['비트코인이 뭔지 검색 좀 해줘', '비트코인'], ['고래에 대해 조사해줘', '고래']]) assert.equal(F.wants(t)?.q, q, t);
  for (const t of ['찾아봐', '검색해봐', '그거 검색해줘']) assert.ok(F.wants(t).again, t); for (const t of ['내 가방 찾아줘', '너 검색할 수 있어?', '나는 검색했어', '고래가 뭐야?', '친구가 나를 찾아']) assert.equal(F.wants(t), null, t);
  assert.ok(F.wants('야동 검색해줘').bad); assert.ok(F.wants('철수 전화번호 검색해줘').bad);
});
test('위키백과 글에서 답을 찾고, 상관없는 글은 버린다', async () => {
  S.cache.clear(); const a = await S.search(T, '수달', wiki([PAGE])); assert.match(a.text, /포유류야/); assert.equal(a.src.url, PAGE.fullurl);
  assert.match((await S.search(T, '수달은 언제 천연기념물이 됐어?', wiki([PAGE]))).text, /1982년/); assert.equal(await S.search(T, '오로라공주', wiki([PAGE])), null);
  await assert.rejects(S.search(T, '너구리', wiki([], 503))); S.cache.clear();
  assert.equal(F.link({ url: 'javascript:alert(1)', title: 'x' }), null);
});
test('찾은 말에는 출처를 붙이고, 외워 두라면 외운다', async () => {
  const c = chat((T, q) => S.search(T, q, wiki([PAGE]))), m = await c.say('수달 검색해줘'); assert.match(m.text, /족제비과/); assert.equal(m.src.url, PAGE.fullurl); await c.tap('외워'); assert.ok(c.r.recs.some(r => r.k === 'doc' && r.title === '수달'));
});
test('모르는 질문과 처음 보는 낱말은 알아서 찾고, 아는 말·수다·개인 이야기는 찾지 않는다', async () => {
  const run = async (...L) => { const seen = [], c = chat(async (T, q) => { seen.push(q); return { exact: true, title: q, text: '답', full: q, src: { url: PAGE.fullurl, title: 'x' } }; }); let m; for (const t of L) m = await c.say(t); return [seen, m]; };
  for (const t of ['카피바라가 뭐야?', '마라탕후루', '양자역학', '블랙핑크 누구야?']) { const [s, m] = await run(t); assert.equal(s.length, 1, t); assert.match(m.text, /몰라서 찾아봤어/); assert.ok(m.src); }
  for (const t of ['고래가 뭐야?', '고래', '푕괸', '안녕', '대박', 'ㅋㅋㅋ', '바보', '나 시험 망쳤어', '우리 반 급훈이 뭐야?', '우리 엄마 생일이 언제야?', '민수 전화번호 뭐야?']) assert.equal((await run(t))[0].length, 0, t);
  assert.equal((await run('학원 가기 싫다', '한자'))[0].length, 0);
});
test('못 찾으면 모른다고 하고 다시 찾을 단추를 보여 준다', async () => {
  let n = 0; const c = chat(async () => { n++; return null; }); const m = await c.say('뿌꾸빵꾸가 뭐야?'); assert.equal(n, 1); c.u.looks = []; assert.ok(m.acts.some(a => /찾아보기/.test(a.l))); const x = await c.say('검색해봐'); assert.equal(n, 2); assert.match(x.text, /뿌꾸빵꾸/); assert.match((await c.say('고래 검색해줘')).text, /숨이 차/);
});
test('연결이 안 되면 솔직하게 말한다', async () => { const e = console.error; console.error = () => {}; const c = chat(async () => { throw new Error('x'); }); assert.match((await c.say('수달 검색해줘')).text, /닿지 않아/); console.error = e; });
