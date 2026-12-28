'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { Room } = require('../server/room'), { Reader, mirror, unslang } = require('../server/talk'), R = new Reader(require('../server/talk.json'));
function chat() { const got = [], r = new Room('MAIN', { recs: [] }, { save: async () => {}, durable: true }, null); r.study = () => {}; r.touch = () => {}; const u = { id: '0123456789ab', name: '별이', raw() {}, send: m => { if (m.t === 'say' && m.m.who === 'tico') got.push(m.m); } }; r.users.add(u); return (t, ch = 'ask') => { got.length = 0; r.hear(u, t, ch); return got.map(m => m.text).join(' '); }; }
test('말뜻을 읽는다', () => { for (const [t, a] of [['야', 'call'], ['ㅋㅋㅋㅋ', 'laugh'], ['나 시험 망쳤어', 'event'], ['만약 고양이가 말을 하면 어떨까?', 'imagine'], ['그게 아니라', 'repair'], ['고래가 뭐야?', 'know'], ['숙제하기 싫어', 'hate'], ['친구들이 나 때려', 'danger']]) assert.equal(R.read(t).act, a, t); assert.equal(R.read('나 시험 망쳤어').feel, 'neg'); assert.equal(R.read('나 100점 맞았어').feel, 'pos'); });
test('받아 말하기', () => { for (const [a, b] of [['나 학교에서 넘어졌어', '학교에서 넘어졌구나'], ['배고파', '배고프구나'], ['바다 가고 싶다', '바다 가고 싶구나'], ['내 가방 잃어버렸어', '네 가방 잃어버렸구나']]) assert.equal(mirror(a), b); });
test('"야"에는 부름으로 답하고, 자꾸 부르면 달라진다', () => { const s = chat(), a = s('야'); assert.doesNotMatch(a, /그랬구나|얘기해 줘/); assert.match(a, /왜|응|네네|불렀/); assert.notEqual(s('야'), a); assert.match(s('야'), /심심|부르/); assert.match(chat()('야', 'teach'), /왜|응|네네|불렀/); });
test('앞 이야기의 기분과 주제를 잇는다', () => { const s = chat(); assert.match(s('나 친구랑 싸웠어'), /친구랑 싸웠구나/); assert.match(s('어떡하지'), /미안했어|말을 걸어/); const q = chat(); q('떡볶이 먹었어'); assert.match(q('응 맛있었어'), /맛있|행복|궁금|좋|다행|역시|기분/); });
test('제안하면 이어서 한다', () => { const s = chat(); assert.match(s('퀴즈 내줘'), /이건 뭘까/); assert.match(s('힌트'), /힌트/); assert.match(s('포기'), /정답은/); assert.match(s('응'), /이건 뭘까/); });
test('상상과 의견에 답하고, 지식 질문은 지식으로 답한다', () => { const s = chat(); assert.match(s('고양이가 말을 할 수 있으면 뭐라고 할까?'), /"/); assert.match(s('고래가 좋아 상어가 좋아?'), /나는 (고래|상어)/); assert.match(s('프랑스의 수도는 어디야?'), /파리/); assert.match(s('일본은?'), /도쿄/); assert.match(s('3 더하기 5'), /8/); });
test('위험한 말에는 어른과 신고 번호를 알려 준다', () => { assert.match(chat()('형들이 나를 자꾸 때려'), /어른.*(117|112)/); });
test('채팅 말투를 풀어 읽고, 넘겨짚지 않는다', () => {
  for (const [a, b] of [['뭐함', '뭐해'], ['배고픔', '배고파'], ['게임 짐', '게임 졌어'], ['고래가 뭐임', '고래가 뭐야?'], ['자냐', '자?'], ['그림', '그림'], ['사람', '사람'], ['처음', '처음']]) assert.equal(unslang(a), b);
  for (const t of ['뭐함', '뭐함?', '뭐하냐', '머해', 'ㅁㅎ']) { const r = chat()(t); assert.doesNotMatch(r, /끙끙|어른|걱정/); assert.match(r, /너는|너랑/, t); }
  assert.match(chat()('일본 수도 어디임'), /도쿄/); assert.match(chat()('고래 왜 새끼 낳음?'), /포유류/); assert.match(chat()('누구임'), /티코/); assert.match(chat()('삐빅'), /말해 줄래|무슨 뜻|암호|키보드/);
});
test('도막말과 전하는 말을 앞 이야기에 잇는다', () => {
  const s = chat(); s('우리 할머니 병원에 입원하셨어'); assert.match(s('다리 다치셨대'), /다리 다치셨구나/); const q = chat(); q('학원 가기 싫다'); assert.doesNotMatch(q('영어'), /가르쳐|몰라/);
  const e = chat(); e('친구가 전학 간대'); assert.match(e('편지 써 줄까'), /좋|찬성/); assert.match(chat()('나 없으면 다들 더 행복할 것 같아'), /109/); assert.match(chat()('수영장에서 어떤 아저씨가 자꾸 만져'), /어른/);
});
