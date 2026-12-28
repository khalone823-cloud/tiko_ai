/* 찾아보기: "검색해 줘"라는 말을 알아듣고, 찾은 글을 티코 말투로 줄인다. (서버판·혼자판이 같이 쓴다) */
(function (root) {
'use strict';
const node = typeof module === 'object', B = node ? require('./brain') : root.TicoBrain, R = node ? require('./read') : root.TicoRead;
const { clean, bare, parse, speak, tail, isQuestion } = B;
const WEB = '(?:인터넷|웹|온라인|나무위키|위키백과|위키피디아|위키|구글|네이버)(?:에서|으로|로|에)?';
const DO = '(?:검색|서치)(?:을|를)? ?(?:좀 ?)?(?:해|부탁)(?: ?(?:줘|줘봐|봐|봐줘|봐 줘|볼래|줄래|주세요|줄 수 있어|요))*|(?:좀 ?)?찾아(?: ?(?:줘|봐|봐줘|봐 줘|볼래|줄래|주세요|와|와 줘|봐 줄래))+|(?:좀 ?)?(?:알아봐|조사해)(?: ?(?:줘|봐|줄래|주세요))*|검색|서치';
const ASK = new RegExp(`^(?:티코야?,? )?(?:(${WEB}) ?)?(.*?) ?(${WEB})? ?(?:한 ?번 ?|좀 ?)?(${DO})$`);
const HARD = /야동|야사|야짤|포르노|섹스|성인 ?(물|영상|사이트)|19금|음란|누드|몰카|노출 ?사진|자위|성관계|(폭탄|총|마약|필로폰|대마|독약|사제 ?무기).*(만드|만들|제조|구하|사는|구매)|자살|자해|죽는 ?(법|방법)/;
const MINE = /^(내|나의|우리|제|저희|네|너의) |전화번호|주민(등록)?번호|비밀번호|비번|집 ?주소|어디 ?사는지|\d{2,4}-\d{3,4}-\d{4}|\S+@\S+/;
/* → { q } 찾을 말 · { again: true } 방금 못 답한 것을 찾으라는 말 · { bad: 이유 } · null */
function wants(raw) {
  const t = bare(raw).replace(/\s+/g, ' '); if (t.length > 120) return null; const m = t.match(ASK); if (!m) return null;
  const web = !!(m[1] || m[3]), s = /검색|서치/.test(m[4]); let q = m[2].trim().replace(/^(그럼|그러면|혹시|이제) /, '');
  if (!q || /^(그거|그걸|그건|그것|그것 ?좀|그럼|그러면|그것도|이거|이걸|답|답을|정답을?|한번|다시|직접|네가|니가|너가)( 좀)?$/.test(q)) return { again: true };
  if (!web && !s && (/알아봐|조사해/.test(m[4]) && /^(나|날|나를|저)$/.test(q) || MINE.test(q) || /(이|가|에서|한테|속에서|방에서)$/.test(q))) return null;   // "내 가방 찾아 줘"
  q = subject(q); return q ? guard(q) : { again: true };
}
function guard(q) { return HARD.test(q) ? { bad: '그건 찾아 주지 않을게. 궁금하거나 걱정되는 일이 있으면 믿을 만한 어른과 이야기해 줘.' } : MINE.test(q) ? { bad: '사람의 개인 정보 같은 건 찾지 않을게. 다른 걸 찾아볼까?' } : { q }; }
function subject(q) {
  q = q.replace(/에 ?대(해서?|한|하여)( ?(정보|내용|자료|것))?( ?(좀|를|을))?$/, '').replace(/ ?(뜻|정보|내용|자료)(을|를) ?좀?$/, ' $1').replace(/(이|가|은|는)? ?(뭔지|무엇인지|뭐인지|누군지|누구인지)( ?좀)?$/, '').trim();
  if (/(은|는|이|가) |(는|은|ㄴ|한|인)지$|뭐|왜|언제|어디|누구|누가|얼마|몇|어떻게/.test(q)) return q; const m = q.match(/^(.+?)(을|를)$/); return m && (tail(m[1]) ? m[2] === '을' : m[2] === '를') ? m[1] : q;
}
/* 질문에서 찾을 낱말들: 그럴듯한 것부터 */
function terms(T, q) {
  const b = bare(q).replace(/(?<=[가-힣])(이|가|은|는)? ?(뭐야|뭔지|무엇이야|누구야|누군지|어디야|언제야|뭐지|뭘까)$/, ''), f = parse(b), out = [], add = x => { x = (x || '').trim(); if (x && x.length < 50 && !/^(뭐|왜|언제|어디|누구?|누가|얼마나?|몇|어떻게)$/.test(x) && !out.includes(x)) out.push(x); };
  if (!/ /.test(b)) add(b); if (f) { add(f.s); if (f.s.includes('의 ')) add(f.s.split('의 ')[0]); } const w = b.match(/^(\S+?)(은|는|이|가|의) /); if (w) add(w[1]); add(b.replace(/[?]/g, '')); add(T.content(b).join(' ')); return out.slice(0, 3);
}
/* 백과 글 → 짧은 반말 몇 문장. 괄호 속 한자·발음은 뺀다 */
function gist(text, n = 2, max = 260) {
  let t = String(text).replace(/\r/g, '').split(/\n+/).filter(l => l.trim() && !/^=+/.test(l.trim())), full = t.filter(l => /[.!?다요야)][\s\])]*$/.test(l) && l.length > 14); t = (full.length ? full : t).join(' '); for (let i = 0; i < 3; i++) t = t.replace(/\s*[（(][^()（）]*[)）]/g, '');
  const S = t.replace(/\[\d+\]/g, '').replace(/\s+([,.])/g, '$1').replace(/\s+/g, ' ').split(/(?<=[가-힣]\.)\s+/).map(s => s.trim()).filter(s => s.length > 5); let out = '';
  for (const s of S.slice(0, n)) { const x = soft(s); if (out && (out + ' ' + x).length > max) break; out += (out ? ' ' : '') + x; } return out.length > max * 1.6 ? out.slice(0, max * 1.6).replace(/\s\S*$/, '') + '…' : out;
}
const soft = s => { s = s.replace(/[.\s]+$/, ''); return (R.soft ? R.soft(s) : speak(s)).replace(/[.\s]+$/, '') + '.'; };
/* 부탁이 없어도 알아서 찾아도 되는 질문인지: 말하는 사람이나 곁의 사람 이야기는 밖으로 보내지 않는다 */
const NEAR = /(^| )(나|난|날|내|내가|나는|나도|나를|나한테|저|제|제가|저는|우리\S*|너|넌|널|네|네가|니가|너는|너도|너의|티코\S*|엄마\S*|아빠\S*|부모님\S*|할머니\S*|할아버지\S*|누나\S*|언니\S*|오빠\S*|형|형이|형은|동생\S*|친구\S*|선생님\S*|쌤\S*|짝꿍\S*|얘\S*|걔\S*|쟤\S*|아까|방금|어제 (뭐|어디))(?= |$)/;
const auto = q => { const b = bare(q); if (b.length < 2 || b.length > 60 || NEAR.test(b)) return null; const g = guard(subject(b) || b); return g.q ? { q: b } : null; };
/* 한 낱말만 툭 던졌는데 처음 보는 말인지: "마라탕후루" */
const TAIL = /(다|어|아|해|지|네|냐|니|래|자|요|까|임|음|함|야|군|구나|걸|게|데|고|서|면|죠|용|여|염|셈|듯|왜|뭐)$/;
/* → { q: 처음 보는 낱말 } · { known: 아는(또는 아는 말과 비슷한) 낱말 } · null */
function novel(T, t, st, o = {}) {
  const w = bare(t).replace(/[?!~.]+$/g, ''); if (!/^(?:[가-힣]{2,12}|[A-Za-z][A-Za-z0-9]{2,20})$/.test(w) || /^(.+?)\1+$/.test(w)) return null;
  if (st && (st.ask || st.offer || st.guess || st.topic && (st.age || 0) < 2)) return null; const s = B.split(w)[0], dict = o.words?.has(w); if (NEAR.test(w) || /^티코/.test(w)) return null;
  if (T.byKey.has(T.key(w))) return o.talk?.(w) ? null : { known: w }; if (o.used?.(w) || !dict && s !== w && s.length > 1 && o.used?.(s) || !dict && (TAIL.test(w) || o.verb?.(w)) || T.vocab().has(w) || T.vocab().has(s)) return null;
  const k = T.like(w); return k && k[1] >= .84 && T.byKey.has(T.key(k[0])) ? { known: w } : { q: w };
}
const plain = s => String(s).replace(/<[^>]*>/g, '').replace(/\*\*|__|^#+ /gm, '').replace(/\[([^\]]+)\]\((?:https?:[^)]*)\)/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
const link = s => { try { const u = new URL(s.url); return u.protocol === 'https:' || u.protocol === 'http:' ? { url: u.href, title: clean(s.title || u.hostname).slice(0, 80) || u.hostname } : null; } catch { return null; } };
const out = { wants, guard, auto, novel, terms, gist, plain, link, isAsk: q => isQuestion(q) || /(왜|언제|어디|누가|누구|얼마|몇|어떻게)/.test(q) }; if (node) module.exports = out; else root.TicoFind = out;
})(globalThis);
