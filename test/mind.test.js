'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { Tico, SEEDS, parse } = require('../server/brain'), { think, parts } = require('../server/mind');
require('../server/voice');
const T = new Tico(); T.load([...SEEDS, { id: 'x1', k: 'fact', text: '몽이는 고양이야', n: '민준', t: 1 }]); for (let i = 0; i < 25; i++) T.train(20);
const E = { name: '별이', like: 0, total: T.items.length, taught: 1, tz: 'Asia/Seoul', now: new Date('2026-12-23T03:05:00Z'), personal: x => x, who: r => r.seed ? '' : r.n };
const run = (q, c) => { const m = think(T, q, c, E); return m?.say ?? (m?.r || T.ask(m?.q || q)).text; };
const after = q => { const r = T.ask(q), f = parse(q); return { s: f.s, q, f, used: r.used }; };
test('기본 상식은 모두 읽을 수 있는 문장이다', () => { for (const s of SEEDS) if (s.k === 'fact') assert.ok(parse(s.text), s.text); assert.ok(SEEDS.length > 600); });
test('자기 자신에 대해 대답한다', () => { assert.match(run('너는 누구야?'), /티코/); assert.match(run('너 챗지피티야?'), /아니/); assert.match(run('너 인터넷 할 수 있어?'), /못/); assert.match(run('너 몇 개 알아?'), new RegExp(E.total.toLocaleString('ko'))); });
test('알 수 없는 것은 모른다고 한다', () => { for (const q of ['내일 날씨 어때?', '로또 번호 알려줘', '비트코인 지금 얼마야?', '지금 대통령이 누구야?']) assert.match(run(q), /몰라|알 수 없/, q); assert.match(run('고래는 몇 살까지 살아?'), /[안못] 배웠/); assert.match(run('머리 아픈데 약 몇 알 먹어?'), /의사/); });
test('문장 구조를 읽는다', () => {
  assert.match(run('고래는 왜 새끼를 낳아?'), /포유류라서/); assert.match(run('이순신이 만든 게 뭐야?'), /거북선/); assert.match(run('한글을 만든 사람은 누구야?'), /세종대왕/); assert.match(run('고래가 사는 곳은 어디야?'), /바다/);
  assert.match(run('고래랑 상어 중에 뭐가 포유류야?'), /^고래/); assert.match(run('금성은 별이야 아니면 행성이야?'), /행성이야/); assert.match(run('독수리랑 펭귄은 새야?'), /둘 다/); assert.match(run('상어는 포유류야?'), /아니.*물고기/); assert.match(run('타조는 새인데 날 수 있어?'), /아니/);
});
test('앞 이야기를 이어서 알아듣는다', () => { assert.match(run('걔는 날 수 있어?', after('펭귄은 뭐야?')), /못/); assert.match(run('중국은?', after('일본의 수도는 어디야?')), /베이징/); assert.match(run('누가 가르쳐 줬어?', after('몽이는 뭐야?')), /민준이 가르쳐/); assert.match(run('왜?', after('고래는 새끼를 낳아?')), /이어서 생각/); });
test('계산과 시계', () => { assert.match(run('12 곱하기 7은?'), /84/); assert.match(run('(2+3)*4 계산해줘'), /20/); assert.match(run('10 나누기 0은?'), /나눌 수 없/); assert.match(run('사과 3개랑 2개 더하면 몇 개야?'), /5개/); assert.match(run('오늘 무슨 요일이야?'), /수요일/); assert.match(run('지금 몇 시야?'), /12시 5분/); });
test('한 문장에 든 여러 지식을 나눈다', () => { assert.deepEqual(parts(T, '판다는 포유류이고 대나무를 먹는다'), ['판다는 포유류야', '판다는 대나무를 먹는다']); assert.deepEqual(parts(T, '고래랑 상어는 바다에 산다'), ['고래는 바다에 산다', '상어는 바다에 산다']); assert.equal(parts(T, '별이는 비행기를 타고 제주도에 갔다'), null); assert.equal(parts(T, '곰은 꿀을 먹고 있다'), null); });
