'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), WebSocket = require('ws');
const { personal } = require('../server/room');
const wait = ms => new Promise(r => setTimeout(r, ms));
async function boot(dir) {
  const p = spawn(process.execPath, [path.join(__dirname, '../server/index.js')], { env: { ...process.env, PORT: '0', DATA_DIR: dir, DATABASE_URL: '' } });
  const port = await new Promise((ok, no) => { p.stdout.on('data', d => { const m = String(d).match(/(\d+)번 포트/); if (m) ok(m[1]); }); p.stderr.on('data', d => no(new Error(String(d)))); });
  return { port, stop: () => new Promise(r => { p.on('exit', r); p.kill('SIGTERM'); }) };
}
function user(port, name, key = name.repeat(20).replace(/[^\w]/g, '') + Buffer.from(name).toString('hex').padEnd(20, '0')) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), got = [];
  ws.on('message', d => got.push(JSON.parse(d))); const o = { got, ws, key,
    send: m => ws.send(JSON.stringify(m)), last: t => got.filter(m => m.t === t).pop(),
    async until(f, what) { for (let i = 0; i < 150; i++) { const x = got.find(f); if (x) return x; await wait(20); } throw new Error('기다리다 끝남: ' + what); },
    async enter(m) { await new Promise(r => ws.on('open', r)); o.send({ ...m, name, key }); return o.until(x => x.t === 'welcome' || x.t === 'err', 'welcome'); },
    async say(text, friend) { const n = got.length; o.send({ t: 'say', text, friend }); await wait(120); return got.slice(n).filter(m => m.t === 'say' && m.m.who === 'tico').pop()?.m; } };
  return o;
}
test('나와 너를 이름으로 바꾼다', () => {
  assert.equal(personal('내 이름은 민수야', '별이'), '별이의 이름은 민수야'); assert.equal(personal('나는 학생이야', '민준'), '민준은 학생이야');
  assert.equal(personal('하늘을 나는 새', '별이'), '하늘을 나는 새'); assert.equal(personal('너는 로봇이야', '별이'), '티코는 로봇이야'); assert.equal(personal('네 개야', '별이'), '네 개야');
});
test('여럿이 가르치고, 권한을 지키고, 다시 켜도 기억한다', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tico-')); let s = await boot(dir);
  const a = user(s.port, '별이'), w = await a.enter({ t: 'create', room: '실험반' }); assert.match(w.code, /^\w{5}$/);
  const b = user(s.port, '민준'), wb = await b.enter({ t: 'join', code: w.code.toLowerCase() }); assert.equal(wb.name, '실험반');
  assert.match((await a.say('고양이는 포유류야')).text, /외웠어/);
  const r = await b.say('고양이는 새끼를 낳아?'); assert.match(r.text, /응! 고양이는 새끼를 낳는다/); assert.equal(r.steps.length, 2);
  await a.say('내 이름은 김별이야'); assert.match((await b.say('별이의 이름이 뭐야?')).text, /김별이/);
  // 모르는 질문에 다른 친구가 답한다
  const q = await a.say('다이아몬드가 뭐야?'); await b.until(m => m.t === 'asks' && m.asks.length === 1, 'asks');
  const seen = b.got.find(m => m.t === 'say' && m.m.id === q.id).m, act = seen.acts.find(x => x.l === '내가 가르쳐 줄게'); assert.ok(act); assert.ok(!q.acts.some(x => x.l === '내가 가르쳐 줄게'));
  b.send({ t: 'act', id: q.id, i: act.i }); await wait(80); await b.say('탄소로 된 보석이야'); assert.equal(a.last('asks').asks.length, 0); assert.equal((await a.say('다이아몬드가 뭐야?')).text, '탄소로 된 보석이야');
  // 친구끼리 말에는 티코가 끼어들지 않는다
  assert.equal(await a.say('점심 뭐 먹지?', true), undefined);
  // 남이 가르친 건 못 지운다 (방장은 가능)
  assert.match((await b.say('고양이 잊어줘')).text, /친구나 방장만/); const id = a.got.find(m => m.t === 'recs' && m.set[0]?.text === '고양이는 포유류야').set[0].id;
  b.send({ t: 'del', id }); b.send({ t: 'wipe' }); b.send({ t: 'edit', id, text: '고양이는 새야' }); await wait(100); assert.match((await a.say('고양이가 뭐야?')).text, /포유류/);
  // 의견이 다르면 되묻고, 다른 친구 지식은 마음대로 못 바꾼다
  await a.say('목성의 위성은 95개야'); const c = await b.say('목성의 위성은 7개야'); assert.match(c.text, /별이가/); assert.deepEqual(c.acts.map(x => x.l), ['예전 게 맞아', '둘 다 맞아']);
  // 이상한 입력에도 살아 있다
  for (const m of ['{', '[]', 'null', '{"t":"act","id":{},"i":"__proto__"}', '{"t":"edit"}', '{"t":"bulk","text":5}']) b.ws.send(m); await wait(2500);
  b.send({ t: 'bulk', text: '물은 100도에서 끓는다. 얼음은 차갑다.\n사과가 영어로 뭐야? | apple' }); await b.until(m => m.t === 'note' && /3개/.test(m.text), 'bulk'); assert.equal((await a.say('사과가 영어로 뭐야?')).text, 'apple');
  await s.stop(); s = await boot(dir); const a2 = user(s.port, '별이'), w2 = await a2.enter({ t: 'join', code: w.code }); assert.equal(w2.host, w.you); assert.ok(w2.recs.length >= 7); assert.equal((await a2.say('다이아몬드가 뭐야?')).text, '탄소로 된 보석이야');
  // 서버 저장이 사라져도 브라우저 사본으로 되살린다
  const recs = w2.recs; await s.stop(); const s3 = await boot(fs.mkdtempSync(path.join(os.tmpdir(), 'tico-')));
  const n = user(s3.port, '민준'); assert.ok((await n.enter({ t: 'join', code: w.code })).gone);
  const old = recs.slice(0, 3), a3 = user(s3.port, '별이'), w3 = await a3.enter({ t: 'join', code: w.code, cache: { name: '실험반', host: w.you, at: old[2].t, recs: old } }); assert.equal(w3.recs.length, 3);
  const b3 = user(s3.port, '민준'), w4 = await b3.enter({ t: 'join', code: w.code, cache: { name: '실험반', host: w.you, at: recs[recs.length - 1].t, recs } }); assert.ok(w4.recs.length > 3); await s3.stop();
});
