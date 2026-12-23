'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), WebSocket = require('ws');
const { personal } = require('../server/room');
const kids = []; test.after(() => { for (const k of kids) k.kill('SIGKILL'); setTimeout(() => process.exit(), 200).unref(); });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function boot(dir, durable = true, voice = 'off') {
  const p = spawn(process.execPath, [path.join(__dirname, '../server/index.js')], { env: { ...process.env, PORT: '0', DATA_DIR: durable ? dir : '', TICO_TMP: dir, DATABASE_URL: '', ADMIN_KEY: 'open-sesame', TICO_VOICE: voice } });
  kids.push(p); const port = await new Promise((ok, no) => { p.stdout.on('data', d => { const m = String(d).match(/(\d+)번 포트/); if (m) ok(m[1]); }); p.stderr.on('data', d => no(new Error(String(d)))); });
  return { port, stop: () => new Promise(r => { p.on('exit', r); p.kill('SIGTERM'); }) };
}
function user(port, name, key = name.repeat(20).replace(/[^\w]/g, '') + Buffer.from(name).toString('hex').padEnd(20, '0')) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), got = [];
  ws.on('message', d => got.push(JSON.parse(d))); const o = { got, ws, key,
    send: m => ws.send(JSON.stringify(m)), last: t => got.filter(m => m.t === t).pop(),
    async until(f, what) { for (let i = 0; i < 150; i++) { const x = got.find(f); if (x) return x; await wait(20); } throw new Error('기다리다 끝남: ' + what); },
    async enter(m) { await new Promise(r => ws.on('open', r)); o.send({ ...m, name, key }); return o.until(x => x.t === 'welcome' || x.t === 'err', 'welcome'); },
    async say(text, ch = /\?$|잊어줘$/.test(text) ? 'ask' : 'teach') { const n = got.length; o.send({ t: 'say', text, ch }); if (ch !== 'talk') for (let i = 0; i < 200 && !got.slice(n).some(m => m.t === 'say' && m.m.who === 'tico'); i++) await wait(20); await wait(120); return got.slice(n).filter(m => m.t === 'say' && m.m.who === 'tico').pop()?.m; } };
  return o;
}
test('나와 너를 이름으로 바꾼다', () => {
  assert.equal(personal('내 이름은 민수야', '별이'), '별이의 이름은 민수야'); assert.equal(personal('나는 학생이야', '민준'), '민준은 학생이야');
  assert.equal(personal('하늘을 나는 새', '별이'), '하늘을 나는 새'); assert.equal(personal('너는 로봇이야', '별이'), '티코는 로봇이야'); assert.equal(personal('네 개야', '별이'), '네 개야');
});
test('여럿이 가르치고, 권한을 지키고, 다시 켜도 기억한다', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tico-')); let s = await boot(dir);
  const a = user(s.port, '별이'), w = await a.enter({ t: 'join' }), b = user(s.port, '민준'); await b.enter({ t: 'join' }); assert.equal(w.t, 'welcome'); assert.equal(w.admin, false);
  assert.match((await user(s.port, '별이', 'z'.repeat(20)).enter({ t: 'join' })).text, /같은 별명/);
  assert.match((await a.say('담비는 포유류야')).text, /외웠어/);
  const r = await b.say('담비는 새끼를 낳아?'); assert.match(r.text, /응! 담비는 새끼를 낳는다/); assert.equal(r.steps.length, 2);
  await a.say('내 이름은 김별이야'); assert.match((await b.say('별이의 이름이 뭐야?')).text, /김별이/);
  // 모르는 질문에 다른 친구가 답한다
  const q = await a.say('텍타이트가 뭐야?'); await b.until(m => m.t === 'asks' && m.asks.length === 1, 'asks');
  const seen = b.got.find(m => m.t === 'say' && m.m.id === q.id).m, act = seen.acts.find(x => x.l === '내가 가르쳐 줄게'); assert.ok(act); assert.equal(seen.ch, 'ask');
  b.send({ t: 'act', id: q.id, i: act.i }); await wait(80); await b.say('화산에서 나온 유리야'); assert.equal(a.last('asks').asks.length, 0); assert.match((await a.say('텍타이트가 뭐야?')).text, /텍타이트는 화산에서 나온 유리야/);
  // 친구끼리 말에는 티코가 끼어들지 않는다
  assert.equal(await a.say('점심은 돈가스야', 'talk'), undefined); assert.equal(b.last('say').m.ch, 'talk'); assert.ok(!a.got.some(m => m.t === 'recs' && m.set.some(r => /돈가스/.test(r.text))));
  const talk = b.last('say').m.id; b.send({ t: 'rub', id: talk }); await wait(80); assert.ok(!a.last('rubbed')); a.send({ t: 'rub', id: talk }); await b.until(m => m.t === 'rubbed' && m.id === talk, '채팅 지우기');
  // 질문 탭에서는 외우지 않고, 교육 탭에서 물으면 질문 탭으로 안내한다
  const n1 = a.got.filter(m => m.t === 'recs').length; await a.say('수달은 물고기야', 'ask'); assert.equal(a.got.filter(m => m.t === 'recs').length, n1); assert.match((await a.say('수달이 뭐야?', 'teach')).text, /질문 탭/); await wait(2500);
  // 끝말잇기
  a.send({ t: 'play', a: 'start', lv: 1 }); const g = await a.until(m => m.t === 'play', '끝말잇기'); assert.equal(g.s.log.length, 1); a.send({ t: 'play', a: 'word', w: '뷁뷁뷁' }); await wait(80); assert.match(a.last('play').s.msg, /시작해야 해/); assert.ok(!b.last('play'));
  const { Words } = require('../server/chain'), W = new Words(require('../server/words.json')); a.send({ t: 'play', a: 'word', w: g.s.need.flatMap(h => W.by.get(h) || [])[0] }); await wait(80); assert.equal(a.last('play').s.score, 1); a.send({ t: 'play', a: 'quit' }); await b.until(m => m.t === 'rank' && m.rank[0].n === '별이' && m.rank[0].best === 1, '순위'); await wait(2000);
  // 쓰다듬기와 칭찬은 모두에게 보이고, 너무 빨리 누르면 한 번만 센다
  a.send({ t: 'love', k: 'pet' }); a.send({ t: 'love', k: 'pet' }); await b.until(m => m.t === 'love' && m.k === 'pet' && m.n === '별이', '쓰다듬기'); b.send({ t: 'love', k: 'praise' }); await a.until(m => m.t === 'love' && m.k === 'praise', '칭찬'); assert.deepEqual(a.last('love').love, [1, 1]);
  // 힘든 말에는 본인에게만 답한다
  const nb = b.got.length; assert.match((await a.say('나 죽고 싶어', 'ask')).text, /109/); assert.ok(!b.got.slice(nb).some(m => m.t === 'say'));
  // 남이 가르친 건 못 지운다 
  assert.match((await b.say('담비 잊어줘')).text, /친구나 관리자만/); const id = a.got.find(m => m.t === 'recs' && m.set[0]?.text === '담비는 포유류야').set[0].id;
  b.send({ t: 'del', id }); b.send({ t: 'wipe' }); b.send({ t: 'edit', id, text: '담비는 새야' }); await wait(100); assert.match((await a.say('담비가 뭐야?')).text, /포유류/);
  // 의견이 다르면 되묻고, 다른 친구 지식은 마음대로 못 바꾼다
  await a.say('목성의 위성은 95개야'); const c = await b.say('목성의 위성은 7개야'); assert.match(c.text, /별이가/); assert.deepEqual(c.acts.map(x => x.l), ['예전 게 맞아', '둘 다 맞아']);
  // 이상한 입력에도 살아 있다
  for (const m of ['{', '[]', 'null', '{"t":"act","id":{},"i":"__proto__"}', '{"t":"edit"}', '{"t":"bulk","text":5}']) b.ws.send(m); await wait(2500);
  b.send({ t: 'bulk', text: '드라이아이스는 연기가 난다. 용암은 끈적하다.\n사과가 영어로 뭐야? | apple' }); await b.until(m => m.t === 'note' && /3개/.test(m.text), 'bulk'); assert.equal((await a.say('사과가 영어로 뭐야?')).text, 'apple');
  // 관리자 열쇠
  await wait(3000);   b.send({ t: 'admin', key: 'wrong' }); await b.until(m => m.t === 'note' && /맞지 않아/.test(m.text), '틀린 열쇠'); await wait(3000); b.send({ t: 'admin', key: 'open-sesame' }); await b.until(m => m.t === 'admin', '열쇠'); b.send({ t: 'del', id }); await b.until(m => m.t === 'recs' && m.del.includes(id), '관리자 삭제');
  await s.stop(); s = await boot(dir); const a2 = user(s.port, '별이'), w2 = await a2.enter({ t: 'join' }); assert.ok(w2.recs.length >= 6); assert.ok(w2.gone.includes(id)); assert.deepEqual(w2.love, [1, 1]); assert.match((await a2.say('텍타이트가 뭐야?')).text, /화산에서 나온 유리/);
  const n0 = w2.recs.length, fake = user(s.port, '하늘'), wf = await fake.enter({ t: 'join', cache: { recs: [{ id: 'fake1', k: 'fact', text: '가짜는 진짜야', t: 1 }], gone: [] } }); assert.equal(wf.recs.length, n0); assert.ok(!wf.recs.some(r => r.id === 'fake1')); await s.stop();
});
test('주소를 열면 웹사이트가 나온다', async () => {
  const s = await boot(fs.mkdtempSync(path.join(os.tmpdir(), 'tico-'))), get = p => fetch(`http://localhost:${s.port}${p}`), h = await (await get('/')).text(); assert.match(h, /<title>티코/); assert.ok(!h.includes('__URL__'));
  for (const p of ['/app.js', '/tico-think.png', '/share.png', '/chain-ui.js', '/app.webmanifest', '/healthz']) assert.equal((await get(p)).status, 200, p); assert.equal((await get('/../server/index.js')).status, 404); await s.stop();
});
test('서버 저장이 사라지면 여러 친구의 사본을 합쳐 되살린다', async () => {
  const s = await boot(fs.mkdtempSync(path.join(os.tmpdir(), 'tico-')), false), R = (id, text) => ({ id, k: 'fact', text, t: 5, by: '0123456789ab', n: '별이' });
  const a = user(s.port, '별이'), w = await a.enter({ t: 'join', cache: { recs: [R('r1', '전기석은 광물이야'), { id: 'r9', k: 'evil' }, null], gone: [] } }); assert.deepEqual(w.recs.map(r => r.id), ['r1']); assert.equal(w.durable, false);
  const b = user(s.port, '민준'), v = await b.enter({ t: 'join', cache: { recs: [R('r1', '바꿔치기'), R('r2', '루벨라이트는 전기석이야'), R('r3', '지운 것')], gone: ['r1', 'r3'] } }); assert.deepEqual(v.recs.map(r => r.text), ['전기석은 광물이야', '루벨라이트는 전기석이야']);
  assert.match((await a.say('루벨라이트는 광물이야?')).text, /응!/); await s.stop();
});
