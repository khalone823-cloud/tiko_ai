'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { Voice, asFact, wish, SOS } = require('../server/voice'), { Tico, SEEDS } = require('../server/brain'), V = new Voice(require('../server/voice.json'));
const Q = [['D', '고래가 뭐야?|고래는 포유류야|고래는 바다에 산다'], ['D', '별이의 생일이 언제야?|별이의 생일은 5월 3일이야'], ['Y', '판다는 동물이야?|판다는 포유류야|포유류는 동물이야'], ['N', '펭귄은 날 수 있어?|펭귄은 날지 못한다'], ['L', '황철석은 금처럼 생겼다'], ['W', '석영에 대해 글 써줘|석영은 광물이야|석영의 굳기는 7이야'], ['S', '고래 이야기 해줘|고래는 바다에 산다'], ['C', '심심해'], ['U', '블랙핑크가 뭐야?|블랙핑크']];
test('문장을 지어내고, 같은 질문에도 다르게 말한다', async () => {
  let made = 0, all = 0; for (const [m, x] of Q) { const s = new Set(); for (let i = 0; i < 12; i++) { const y = await V.write(m, x, null); all++; if (y) { made++; s.add(y); assert.ok(V.check(m, x, y)); } } assert.ok(s.size > 1, `${m} 한 가지로만 말함`); } assert.ok(made / all > .9, `${made}/${all}`);
});
test('사실과 다른 문장은 버린다', () => {
  const ok = (m, x, y) => V.check(m, x, y);
  assert.ok(ok('D', '고래가 뭐야?|고래는 바다에 산다', '고래는 바다에 살아.')); assert.ok(!ok('D', '고래가 뭐야?|고래는 바다에 산다', '고래는 바다에 살지 않아.')); assert.ok(!ok('D', '고래가 뭐야?|고래는 바다에 산다', '고래는 사막에 살아.'));
  assert.ok(!ok('N', '펭귄은 날 수 있어?|펭귄은 날지 못한다', '아니, 펭귄은 날아.')); assert.ok(!ok('D', '석영 굳기는?|석영의 굳기는 7이야', '석영의 굳기는 9야.')); assert.ok(!ok('S', '이야기 해줘|고래는 바다에 산다|펭귄은 날지 못한다', '옛날 옛날에 고래가 있었어. 고래는 날지 못했어. 끝!'));
});
test('답을 사실로 바꾸고, 부탁과 위험한 말을 알아듣는다', () => {
  assert.equal(asFact('다이아몬드가 뭐야?', '탄소로 된 보석이야'), '다이아몬드는 탄소로 된 보석이야'); const T = new Tico(); T.load(SEEDS); assert.equal(wish(T, '고양이랑 강아지 비교해줘').mode, 'M'); assert.equal(wish(T, '고래 이야기 지어줘').mode, 'S'); assert.equal(wish(T, '고래가 뭐야?'), null); assert.ok(SOS.test('나 죽고 싶어'));
});
test('비슷한 말을 알아듣고, 다른 말은 건드리지 않는다', () => {
  const T = new Tico(), sk = w => V.words.C.has(w), f = s => T.fix(s, sk).text; T.load(SEEDS);
  for (const w of ['푕괸', '팽귄', '펜귄', '푕귄']) assert.equal(f(`${w}이 뭐야?`), '펭귄이 뭐야?'); assert.equal(f('고레는 동물이야?'), '고래는 동물이야?'); assert.equal(f('세종데왕은 뭘 만들었어'), '세종대왕은 뭘 만들었어');
  for (const s of ['고래가 뭐야?', '사슴이 뭐야?', '오로라가 뭐야', '고려가 뭐야?', '오늘 학교 갔어', '판다가 뭐야?']) assert.equal(f(s), s);
  T.load([...SEEDS, { id: 'x', k: 'fact', text: '스테고사우루스는 공룡이야' }]); assert.equal(f('스태고사우르스가 뭐야?'), '스테고사우루스가 뭐야?');
});
test('잡담은 상대의 말과 이어져야 한다', async () => {
  const ok = (x, y) => V.check('C', x, y); assert.ok(ok('모기 물렸어', '앗, 모기에 물렸구나. 많이 아파?')); assert.ok(!ok('모기 물렸어', '우와, 정말 축하해!')); assert.ok(ok('영화 봤어', '영화를 봤구나! 재미있었어?')); assert.ok(!ok('영화 봤어', '속상했겠다.')); assert.ok(!ok('축구 이겼어', '아쉬웠겠다.')); assert.ok(!ok('심심해', '잘 자! 좋은 꿈 꿔.'));
});
