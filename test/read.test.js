'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { Room, tidy } = require('../server/room'), { isText, pack, read, soft } = require('../server/read');
const WIKI = '수달\n\n수달(영어: Eurasian otter)은 족제비과에 속하는 포유류이다. 몸길이는 약 70cm이고 꼬리는 40cm 정도이다.[2] 주로 하천이나 호숫가에 살며, 물고기를 잡아먹는다.\n\n== 번식 ==\n* 임신 기간은 약 63일이다.\n* 한 번에 2~4마리의 새끼를 낳는다.';
const NOVEL = '달빛 우체국\n\n민호는 작은 섬마을에 사는 열두 살 소년이었다. 그는 매일 저녁 등대에 올라가 바다를 바라보았다. 아버지가 배를 타고 나가 돌아오지 않았기 때문이다.\n\n어느 날 밤, 민호는 등대 아래에서 이상한 우체통을 발견했다. "여기에 편지를 넣으면 달까지 간단다." 고양이가 말했다.\n민호는 떨리는 손으로 편지를 썼다. 다음 날 아침 할머니는 부엌에서 미역국을 끓이고 있었다. 민호는 울음을 터뜨렸다.';
const POEM = '겨울 창가\n\n눈이 내린다\n창문에 별이 붙는다\n\n나는 손끝으로\n작은 배를 그리고\n배는 하얀 바다를 건넌다';
function room() {
  const got = [], r = new Room('MAIN', { recs: [] }, { save: async () => {}, durable: true }, null); r.study = () => {}; r.touch = () => {};
  const u = { id: '0123456789ab', name: '별이', raw() {}, send: m => { if (m.t === 'say' && m.m.who === 'tico') got.push(m.m); } }; r.users.add(u); return { r, u, say(t, ch = 'ask') { got.length = 0; r.hear(u, t, ch); return got.map(m => m.text).join(' '); } };
}
test('긴 글과 한 줄 지식을 구별한다', () => { for (const t of [WIKI, NOVEL, POEM]) assert.ok(isText(t)); for (const t of ['고양이는 동물이야', '고래는 포유류야. 상어는 물고기야.', '물은 100도에서 끓는다.\n사과가 영어로 뭐야? | apple\n자전거=따릉이']) assert.ok(!isText(t), t); });
test('백과 글을 읽고 사실로 답한다', () => { const o = room(); assert.match(o.say(WIKI, 'teach'), /"수달" 글 잘 읽었어/); assert.match(o.say('수달은 뭘 먹어?'), /물고기/); assert.match(o.say('수달의 몸길이는 얼마야?'), /70cm/); assert.match(o.say('수달 임신 기간은 며칠이야?'), /63일/); assert.match(o.say('수달은 어디에 살아?'), /호숫가/); assert.match(o.say('수달은 영어로 뭐야?'), /Eurasian otter/); });
test('소설을 읽고 누가·어디·왜·요약에 답한다', () => {
  const o = room(); assert.match(o.say(NOVEL, 'teach'), /이야기 잘 읽었어/); assert.match(o.say('누가 나와?'), /민호.*할머니/); assert.match(o.say('민호는 어디에서 우체통을 발견했어?'), /^등대 아래야/); assert.match(o.say('누가 미역국을 끓였어?'), /^할머니야/); assert.match(o.say('민호는 왜 등대에 올라갔어?'), /아버지가.*때문이야/); assert.match(o.say('고양이는 뭐라고 말했어?'), /달까지/); assert.match(o.say('민호는 무슨 음식을 좋아해?'), /안 나와/); assert.match(o.say('이 소설 요약해줘'), /민호.*우체통/); assert.match(o.say('결말은 어떻게 돼?'), /울음/); assert.match(o.say('고래는 어디에 살아?'), /바다/);
});
test('시를 읽는다', () => { const o = room(); o.say(POEM, 'teach'); assert.match(o.say('이 시는 무슨 내용이야?'), /2연으로 된 시/); assert.match(o.say('창문에 뭐가 붙어?'), /^별이야/); assert.match(o.say('배는 어디를 건너?'), /하얀 바다/); });
test('질문 탭의 긴 글은 물어보고 외운다, 같은 글은 두 번 안 외우고, 글째로 잊는다', () => {
  const o = room(); assert.match(o.say(NOVEL), /외워 둘까/); assert.equal(o.r.recs.length, 0); o.say(NOVEL, 'teach'); assert.equal(o.r.recs.length, 1); assert.match(o.say(NOVEL, 'teach'), /이미 읽은/); assert.match(o.say('달빛 우체국 잊어줘'), /잊었어/); assert.equal(o.r.recs.length, 0);
});
test('아주 긴 글은 나눠 저장하고 그대로 되붙는다', () => { const o = room(), big = Array.from({ length: 900 }, (_, i) => `별이는 ${i}번 길에서 작은 돌을 주웠다. 그리고 천천히 걸었다.`).join('\n'), p = pack(o.r.T, big, 'g1'); assert.ok(p.parts.length > 1 && p.parts.every(x => x.text.length <= 12000)); assert.equal(p.parts.map(x => x.text).join(''), big); assert.ok(tidy({ ...p.parts[0], id: 'a' })); assert.equal(tidy({ k: 'doc', id: 'a', g: 'g', i: 0, title: '', text: 'x'.repeat(13000) }), null); });
test('문장 끝을 티코 말투로 바꾼다', () => { for (const [a, b] of [['바다에 산다', '바다에 살아'], ['소년이었다', '소년이었어'], ['고개를 끄덕였다', '고개를 끄덕였어'], ['포유류이다', '포유류야'], ['화산이에요', '화산이야'], ['물을 마십니다', '물을 마셔']]) assert.equal(soft(a), b); });
