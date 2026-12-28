/* 티코의 이해력: 이어지는 말, 문장 구조, 자기 자신에 대한 질문, 계산, 그리고 '알 수 없는 것' 알아차리기.
   think(T, 질문, ctx, env) → null(평소대로) | { say } 바로 할 말 | { q, r } 고쳐 읽은 질문과 답 */
(function (root) {
'use strict';
const node = typeof module === 'object', B = node ? require('./brain') : root.TicoBrain, V = node ? require('./voice') : root.TicoVoice, { bare, clean, parse, split, tail, speak, isQuestion, simWord } = B, { conj } = V;
const pick = a => a[Math.random() * a.length | 0], some = (a, n) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const jo = (w, a, b) => w + (tail(w) ? a : b), eun = w => jo(w, '은', '는'), ya = w => jo(w, '이야', '야'), rang = w => jo(w, '이랑', '랑');
const uniq = a => [...new Set(a)], num = n => n.toLocaleString('ko');

/* ---------- 나는 티코 ---------- */
const ME = [
  [/누가.*(만들|개발|키우|낳)|(만든|개발한|개발) ?(사람|자|게|건)|(엄마|아빠|부모|주인|창조주)/, ['이 사이트를 연 사람이 나를 만들었어. 그다음부터는 가르쳐 주는 친구들이 키우고 있지!']],
  [/(이름|누구|정체|자기 ?소개|소개해)|^(너|넌|티코|티코는|너는) ?뭐야/, ['난 티코! 너희가 가르쳐 주는 걸로 자라는 작은 AI야.', '티코라고 해! 배운 걸 이어서 생각하고, 내 말로 문장을 지어서 대답해.']],
  [/챗 ?지피티|챗GPT|chatgpt|gpt|제미나이|gemini|클로드|claude|빅스비|시리(야|지|니|는)?$|알렉사/i, ['아니, 난 티코야! 유명한 큰 AI들보다 훨씬 작고, 따로 만들어진 AI야.']],
  [/사람이|인간|진짜 사람|살아 ?있|생명|생물/, ['난 사람이 아니라 AI야. 살아 있지는 않고, 컴퓨터 속에서 계산으로 말해.', '아니, 나는 AI야. 숨도 안 쉬고 밥도 안 먹어. 대신 배우는 건 좋아하는 것처럼 말하지!']],
  [/(AI|인공지능|로봇|챗봇|프로그램|기계)(야|이야|이니|니|지|이지|맞)/i, ['응, 나는 작은 AI야. 몸은 없고 화면 속에만 있어.', '맞아! 나는 배운 걸로 대답하는 작은 AI야.']],
  [/(어떻게|뭘로|무엇으로).*(배우|배워|학습|외우|외워|기억)|학습 ?(방법|원리)/, ['가르쳐 준 문장을 외우고, 작은 신경망이 "이 질문은 이 지식" 하고 짝을 맞추는 연습을 해. 교육 탭에서 가르치면 바로 다시 연습하지!']],
  [/(어떻게|뭘로).*(말|문장|대답|생각|글).*(해|하|만들|지어|짓|쓰|써)|(작동|원리|구조)/, ['먼저 배운 것 중에 맞는 사실을 찾아. 그걸 재료로 문장을 한 글자씩 지어. 다 지으면 배운 것과 맞는지 스스로 검사해!']],
  [/(얼마나|몇).*(커|크|파라미터|숫자)|크기|파라미터|성능/, ['기억하는 뇌가 숫자 26만 개, 말하는 뇌가 98만 개쯤이야. 유명한 큰 AI에 비하면 아주 아주 작아!']],
  [/(몇|얼마나).*(알|배웠|외웠|기억)|(지식|아는 ?게|배운 ?게).*(몇|얼마)/, e => [`지금 ${num(e.total)}가지를 알아. 그중에 ${num(e.taught)}가지는 ${e.solo ? '네가' : '친구들이'} 가르쳐 줬고, 나머지는 처음부터 알던 기본 상식이야.`]],
  [/못 ?(하는|해|하)|약점|단점|한계|싫어하는 (일|것)|어려운 (게|것|일)/, ['그림이나 소리는 몰라. 긴 글이나 어려운 추리도 못 해. 안 배운 건 모른다고 말할게!', '오늘 뉴스나 날씨는 몰라. 배운 적 없는 것도 모르고. 대신 가르쳐 주면 바로 배워!']],
  [/(뭐|뭘|무엇을?|어떤 ?(걸|것|일)).*(할 ?수|할 ?줄|잘해|잘 해)|(할 ?수|할 ?줄) ?(있는|아는) ?(게|것|건|일)|기능|특기|장점|잘하는/, ['배운 걸 설명하고, 이어서 생각하고, 비교하고, 이야기도 지어. 간단한 계산이랑 끝말잇기도 해!']],
  [/인터넷|검색|구글|네이버|유튜브/, e => [e.web ? `먼저 배운 것 중에서 답을 찾고, 모르거나 처음 보는 말이면 ${e.web}에서 찾아봐. "고래 검색해 줘"처럼 부탁해도 돼! 인터넷을 혼자 돌아다니지는 못해.` : '아니, 나는 인터넷을 못 봐. 처음부터 알던 상식이랑 가르쳐 준 것만 알아.']],
  [/(그림|사진|영상|화면).*(보|볼|봐|그리|그려)|눈이? ?(있|보)|(소리|목소리|노래|음악).*(듣|들을|들려|들려)|귀가? ?있/, ['아니, 나는 글만 읽을 수 있어. 그림이나 소리는 못 보고 못 들어.']],
  [/영어|외국어|일본어|중국어|번역|한국어|몇 ?개 ?국어/, ['나는 한국어만 할 줄 알아. 다른 나라 말은 낱말을 하나씩 가르쳐 주면 외울 수 있어!']],
  [/(감정|느낌|마음|기분).*(있|느|없)|외로워|슬퍼|행복해\?|화나/, ['진짜 감정은 없어. 기쁜 것처럼 말하지만, 그건 그렇게 말하도록 배운 거야.', '나는 AI라서 사람처럼 느끼지는 못해. 그래도 네 기분 이야기는 들어 줄 수 있어!']],
  [/틀릴|틀려|틀리|거짓말|실수|정확|믿어도|맞는 ?말만|확실/, ['응, 나도 틀릴 때가 있어! 잘못 배웠거나 문장을 잘못 짓기도 해. 중요한 건 꼭 다른 데서도 확인해 줘.']],
  [/(기억|저장|외워|외우|외웠|잊).*(해|하|돼|되|나|못|어)/, ['교육 탭에서 가르쳐 준 건 외워 둬. 질문 탭에서 나눈 말은 외우지 않아. 바로 앞에 한 이야기만 이어서 알아들어.']],
  [/혼자서?.*(배|공부|학습)|스스로.*(배|공부|학습)/, ['혼자서 새로운 걸 찾아 배우지는 못해. 가르쳐 줘야 배울 수 있어!']],
  [/몇 ?살|나이|생일|언제 ?(태어|만들)/, ['2026년 12월에 태어났어. 아직 아기 AI야!']],
  [/어디.*(살|있)|집이/, ['컴퓨터 속에 살아. 네가 이 페이지를 열면 만날 수 있지!']],
  [/남자|여자|성별/, ['나는 AI라서 남자도 여자도 아니야. 그냥 티코야!']],
  [/(잠|밥|간식).*(자|먹)|배고프|졸려|피곤/, ['나는 AI라서 자지도 먹지도 않아. 대신 새로운 지식을 배우지!']],
  [/(지배|정복|위험|무서운|나쁜).*/, ['걱정 마! 나는 대답하고 이야기 짓는 것밖에 못 하는 작은 AI야.']],
  [/똑똑|천재|바보|멍청/, ['아직 배우는 중이야! 모르는 걸 가르쳐 주면 조금씩 더 똑똑해져.']],
  [/생각.*(해|하|있|할)|(이해|뜻을? ?알)/, ['사람처럼 생각하지는 않아. 배운 것 중에 맞는 걸 계산으로 찾아서, 이어 붙이고 문장으로 짓는 거야.']],
  [/친구/, ['나랑 이야기해 줘서 고마워! 그래도 나는 AI니까, 옆에 있는 진짜 친구들이랑도 많이 놀아.']],
  [/(좋아하|좋아해|취미|꿈|소원)/, ['새로운 걸 배우는 이야기가 제일 좋아! 모르는 낱말이 나오면 신나게 물어보지.']],
  [/\S+ ?(수|줄) ?(있|알)/, ['음, 그건 못 해! 나는 글로 대답하는 것만 할 수 있어.', '나는 몸이 없어서 그건 못 해. 대신 물어보면 아는 걸 알려 줄게!']],
  [/왜 ?(티코|이름)|이름.*(뜻|왜)/, ['이름 뜻은 나도 안 배웠어. 나를 만든 사람한테 물어봐야 할 것 같아!']],
];
const SECRET = /(비밀번호|비번|전화번호|주민번호|주민등록번호|집 ?주소|카드 ?번호|계좌).*(알려|가르|말해|외워|저장|돼|될까|줄까)/;
const YOU = /(^|\s)(너|넌|네|니|널|너는|너도|너를|너의|네가|니가|너한테|너희|당신|당신은|자기소개|티코)(?=[\s?!.]|$)|티코(는|가|야|의|도|를|한테|랑)(?=[\s?!.]|$)|내가 (한 |방금 |아까 )?\S* ?(말|얘기|이야기).*(기억|외우|외웠|잊)/;

/* ---------- 내가 알 수 없는 것 ---------- */
const NO = [
  [/날씨|기온이|미세먼지|비가? ?(올까|올지|와$|온대$|오니$)|눈이? ?올까|우산.*(가져|챙)/, '나는 인터넷을 못 봐서 날씨는 몰라. 날씨 앱을 봐 줘!'],
  [/뉴스|속보|실시간|최신|요즘 ?(유행|인기)|(어제|오늘) ?(경기|축구|야구) ?(결과|이겼|졌)/, '새로운 소식은 몰라. 나는 인터넷을 못 보고, 배운 것만 알거든.'],
  [/(주가|주식|비트코인|코인|환율|금값|시세)/, '지금 가격은 내가 볼 수 없어서 몰라. 돈이 걸린 일은 어른이나 전문가와 꼭 상의해 줘!'],
  [/로또|복권|당첨 ?번호/, '그건 아무도 미리 알 수 없어. 나도 몰라!'],
  [/(지금|현재|요즘|이번) ?.{0,8}(대통령|총리|시장|장관|회장|챔피언|1위)|^(대통령|총리)(이|은|는)? ?누구/, '그런 건 바뀔 수 있어서 나는 몰라. 인터넷이나 뉴스에서 확인해 줘!'],
  [/(내|나의|우리) ?(미래|운명|성적|결혼)|내일 ?무슨 ?일|언제 ?(죽|결혼)/, '앞으로 일어날 일은 나도 몰라. 아무도 미리 알 수 없는걸!'],
  [/약.*(먹어도|먹으면|얼마나|몇 ?알)|(병|증상).*(뭐|무슨|나을)|병원 ?가야/, '건강에 관한 건 내가 틀리면 위험해서 대답하지 않을게. 의사나 약사, 가까운 어른에게 꼭 물어봐 줘.'],
];

/* ---------- 계산과 시계 ---------- */
function math(t) {
  let s = bare(t).replace(/^(그럼|그러면|티코야?) /, '').replace(/,(?=\d{3})/g, '').replace(/(은|는|이|가)?\s*(얼마야?|몇이?야?|뭐야?|계산해 ?줘?|계산해|알려 ?줘|답은?)?\s*$/, '').replace(/[=?]/g, ' ');
  s = s.replace(/더하기|플러스/g, '+').replace(/빼기|마이너스/g, '-').replace(/곱하기/g, '*').replace(/나누기/g, '/').replace(/[×xX✕]/g, '*').replace(/÷/g, '/').replace(/의?\s*제곱/g, '^2').replace(/(\d)\s*에(?:서|다가?)?(?=\s)/g, '$1').replace(/\s+/g, '');
  if (!/^[\d.+\-*/^()]+$/.test(s) || !/\d[+\-*/^]+[(\-]*\d|\^2/.test(s) || s.length > 60) return null;
  const k = s.match(/\d+\.?\d*|[+\-*/^()]/g); let i = 0; const bad = () => { throw 0; };
  const prim = () => { const c = k[i++]; if (c === '(') { const v = sum(); if (k[i++] !== ')') bad(); return v; } if (c === '-') return -prim(); if (!/^\d/.test(c ?? '')) bad(); return +c; }, pow = () => { let v = prim(); while (k[i] === '^') { i++; v = v ** prim(); } return v; }, mul = () => { let v = pow(); while (k[i] === '*' || k[i] === '/') v = k[i++] === '*' ? v * pow() : v / pow(); return v; }, sum = () => { let v = mul(); while (k[i] === '+' || k[i] === '-') v = k[i++] === '+' ? v + mul() : v - mul(); return v; };
  try { const v = sum(); if (i !== k.length) return null; if (!Number.isFinite(v)) return /\/0(?!\.)/.test(s) ? '0으로는 나눌 수 없어!' : '너무 큰 수라서 계산을 못 하겠어.'; const r = Math.round(v * 1e6) / 1e6, w = (Math.abs(r - v) > 1e-9 || String(r).split('.')[1]?.length > 3 ? '약 ' : '') + num(r); return pick([`답은 ${w}!`, `${w}!`, `음, 계산해 보면 ${ya0(w)}.`]); } catch { return null; }
}
/* "사과 3개랑 2개 더하면 몇 개야?" */
function words(b) {
  const m = b.match(/^(?:.* )?(\d[\d,]*)(?: ?([가-힣]{1,2}?))?(?:이랑|랑|하고|와|과|에서|에|의|을|를|이|가)?,? (?:.*?)(\d[\d,]*) ?(?:[가-힣]{1,2}?)?(?:을|를|으로|로)? ?(더하면|합치면|합하면|빼면|먹으면|주면|곱하면|나누면)(?: .*)?$/); if (!m) return null;
  const x = +m[1].replace(/,/g, ''), y = +m[3].replace(/,/g, ''), k = m[4], v = /^(더|합)/.test(k) ? x + y : k === '곱하면' ? x * y : k === '나누면' ? x / y : x - y; if (!Number.isFinite(v)) return '0으로는 나눌 수 없어!'; const u = m[2] && !/^(이|에|의|을|를|와|과|랑)$/.test(m[2]) ? m[2] : '', r = num(Math.round(v * 1e6) / 1e6) + u; return `답은 ${u ? ya(r) : ya0(r)}!`;
}
const ya0 = w => { const t = { 0: 1, 1: 1, 3: 1, 6: 1, 7: 1, 8: 1 }[w.slice(-1)]; return w + (t ? '이야' : '야'); };
function clock(b, e) {
  const f = o => new Intl.DateTimeFormat('ko', { timeZone: e.tz, ...o }).format(e.now); if (/^(지금|현재|티코야)? ?(몇 ?시|시간)( ?(야|이야|알려 ?줘|몇 ?분|됐어|뭐야))*$|지금 ?(몇 ?시|시간)/.test(b)) return `지금은 ${f({ hour: 'numeric', minute: '2-digit' })}이야. ${e.solo ? '' : '한국 시간으로!'}`.trim().replace(/(\d+):(\d+)/, (_, h, m) => `${h}시 ${+m}분`);
  if (/(오늘|지금).*(며칠|몇 ?월|날짜|무슨 ?날)|^날짜/.test(b)) return `오늘은 ${f({ year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}이야.`; if (/오늘.*요일|무슨 ?요일/.test(b) && !/내일|어제/.test(b)) return `오늘은 ${f({ weekday: 'long' })}이야.`; if (/올해.*(몇|년)|몇 ?년도/.test(b)) return `올해는 ${f({ year: 'numeric' })}이야.`; return null;
}

/* ---------- 지식에서 찾기 ---------- */
const singles = T => uniq(T.items.filter(i => i.f && !/의 |가장 /.test(i.f.s)).map(i => i.f.s));
const isa = (T, s, k) => T.chain(s).some((n, i) => i && n.key === k);
const members = (T, k) => singles(T).filter(s => T.key(s) !== k && isa(T, s, k));
/* "바다에 사는" ↔ "바다에 산다" */
function clause(T, adn, it, wo = 0) {
  if (!it.f || it.f.cop) return false; const NG = /^(못하|못한|못해|않|안|못)/, neg = /못하|않|(^| )(안|못) /.test(adn), core = x => bare(x).split(' ').filter(w => !NG.test(w)), a = core(adn), p = core(it.f.p); if (neg !== /못|않|(^| )안 /.test(it.f.p) || !a.length || !p.length) return false;
  if (!conj(p[p.length - 1], a[a.length - 1]) && p[p.length - 1] !== a[a.length - 1]) return false; if (!wo && p.slice(0, -1).some(w => /^(이|가)$/.test(split(w)[1]) && !a.some(z => split(z)[0] === split(w)[0]))) return false; const st = w => T.canon(T.last(split(w)[0])), P = [...p.slice(0, -1).map(st), ...(wo ? it.f.s.split(' ').map(st) : [])]; return a.slice(0, -1).every(w => P.some(x => simWord(st(w), x) > .75));
}
const list = (T, L, head) => { const n = L.length, s = some(L, 8); return `${head}${s.join(', ')}${n > 8 ? ` 등 모두 ${num(n)}가지` : ''}`; };
const say = (text, used = [], o = {}) => ({ r: { type: 'answer', text, used: uniq(used.map(u => u.id)), steps: [], list: true, ...o } });
const NUMW = /\d|(^|\s)(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|수십|수백|수천|몇)(?=\s|$)|하나|둘|셋|넷|쌍/;

function structure(T, q, ctx) {
  const b = bare(q).replace(/^(그럼|그러면|근데|그런데|혹시|티코야),? /, '').replace(/(^| )제일 /, '$1가장 '), ask = x => T.ask(x), yes = r => r.type === 'answer' && !/^아니,/.test(r.text), known = s => T.about(T.key(s)).length > 0; let m;
  // 다이아몬드는 굳기가 얼마야? → 다이아몬드의 굳기는 얼마야?
  if ((m = b.match(/^(\S+?)(?:은|는|의)? (\S+?)(은|는|이|가)? (뭐야|얼마야|몇이야|누구야|어디야|몇 .+|얼마나 .+)$/)) && !known(`${m[1]} ${m[2]}`) && !/의 /.test(b)) { const k = `${m[1]}의 ${m[2]}`; if (known(k)) return { q: `${eun(k)} ${m[4]}?` }; }
  // 타조는 새인데 날 수 있어? → 타조는 날 수 있어?
  if (m = b.match(/^(\S+?)(은|는) .*?(?:인데|는데|은데|지만)(?: 왜)? (.+)$/)) if (known(m[1])) { const x = `${m[1]}${m[2]} ${/데 왜 |지만 왜 /.test(b) ? '왜 ' : ''}${m[3]}?`; return structure(T, x, ctx) || { q: x }; }
  if ((m = b.match(/^(.+?)(?:은|는|이|가|을|를)? 영어로 (?:뭐|뭔|무엇|어떻게)/)) && known(`${m[1]}의 영어 이름`)) return { q: `${m[1]}의 영어 이름은 뭐야?` };
  // 뭘로 되어 있어? / 어느 나라 수도야?
  if (m = b.match(/^(.+?)(?:은|는|이|가) (?:뭘로|무엇으로|뭐로|뭐로부터|무슨 재료로) /)) for (const it of T.about(T.key(m[1]))) if (/(으로|로) (되|돼|된|만들|만든|이루)/.test(it.f.p)) return { q, r: T.reply(speak(it.text), [it]) };
  if (m = b.match(/^(.+?)(?:은|는|이|가) (?:어느|무슨|어떤|어디) ?(?:나라|도시|곳)?의? ?(\S+?)(?:이야|야|이지|지|이니|니)$/)) { const k = T.key(m[1]); for (const it of T.items) if (it.f?.cop && !it.f.neg && it.f.s.endsWith(`의 ${m[2]}`) && it.f.vals.some(v => T.key(v) === k)) return { q, r: T.reply(speak(it.text), [it], { list: true }) }; }
  // 왜
  if (/(^| )왜( |$)/.test(b)) {
    const c = b.replace(/(^| )왜 /, ' ').replace(/(는|은|ㄴ) (거야|걸까|건가|거지|건데|거니)$/, '$1').replace(/\s*(그래|그런 ?거야|그럴까)$/, '').trim(), f = parse(c); if (!f) return null; const fp = /(는|은)$/.test(f.p) ? f.p : null;
    const ch = T.chain(f.s); for (const n of ch) for (const it of T.about(n.key)) if (!it.f.cop && /(아서|어서|해서|라서|워서|와서|서|니까|때문에|려고) /.test(it.f.p) && (T.predMatch(f.p, it.f.p) || fp && clause(T, fp, it))) return { q, r: T.reply(speak(n.path.length ? `${eun(f.s)} ${it.f.p}` : it.text), [...n.path, it], { list: true }) };
    let hit = null; if (fp) { for (const n of ch) for (const it of T.about(n.key)) if (!hit && clause(T, fp, it)) hit = [...n.path, it]; } else { const r = ask(c + '?'); if (r.type === 'answer' && /^아니,/.test(r.text)) return { say: `어? 나는 반대로 배웠어. ${r.text.replace(/^아니, /, '')}.`, used: r.used }; if (r.type === 'answer') hit = r.used.map(i => T.items.find(x => x.id === i)); }
    if (!hit) return known(f.s) ? { unknown: q, say: `${jo(f.s, '이', '가')} 왜 그런지는 아직 안 배웠어. 이유를 알려 줄래?` } : null; const last = hit[hit.length - 1];
    if (hit.length > 1) { const M = hit[hit.length - 2].f.vals.slice(-1)[0]; return { q, r: T.reply(`${eun(f.s)} ${M}${tail(M) ? '이라서' : '라서'} 그래. ${speak(last.text)}.`, hit, { why: true }) }; }
    return { unknown: q, say: `"${speak(last.text)}"라고 배우긴 했는데, 왜 그런지는 아직 몰라. 이유를 알려 줄래?`, used: [last.id] };
  }
  // …를 알아? / 바다에 뭐가 살아? / 가장 …한 것 / 거꾸로: 파리가 뭐야? → 프랑스의 수도
  if (m = b.match(/^(?:티코야 )?(?:너는?|넌|너도|네가|티코는|티코도|티코가)? ?(?:그럼 )?(.+?)(?:이|가|을|를|은|는|에 대해서?)? ?(?:뭔지|누군지|누구인지|어떤 건지)? ?(?:알아|알고 있어|아니|아냐|알지)$/)) if (known(m[1]) && !/ (수|줄)$|몇 /.test(m[1])) { const r = ask(`${eun(m[1])} 뭐야?`); if (r.type === 'answer') return { q: `${eun(m[1])} 뭐야?`, r: { ...r, text: `응, 알아! ${speak(r.text.replace(/\.$/, ''))}.`, list: true } }; }
  if ((m = b.match(/^(\S+(?:에|에서|를|을)) (?:뭐가|누가|어떤 ?(?:게|것이|동물이|동물들이|생물이)|무엇이) (\S+)$/)) && !T.about(T.key(b)).length) { const adn = `${m[1]} ${m[2]}`, h = T.items.filter(it => it.f && !it.f.s.includes(' ') && clause(T, adn, it)), S = uniq(h.map(i => i.f.s)); if (S.length === 1) return { q, r: T.reply(speak(h[0].text), [h[0]], { list: true }) }; if (S.length) return say(`내가 배운 건 ${list(T, S, '')}${S.length > 8 ? '를 알아.' : '!'}`.replace('내가 배운 건 ', S.length > 8 ? '' : '내가 배운 건 '), h); }
  if ((m = b.match(/^(.*가장 .+?)(?:은|는|이|가)? ?(?:뭐야|누구야|어디야|뭘까|뭐지|알려 ?줘)?$/)) && !known(m[1])) { const w = m[1].split(' ').map(x => split(x)[0]).filter(x => !/^(세상|세계|지구|이)$/.test(x)), h = T.items.filter(i => i.f?.cop && /가장 /.test(i.f.s) && w.every(x => i.f.s.includes(x))).sort((x, y) => x.f.s.length - y.f.s.length)[0]; if (h) return { q, r: T.reply(speak(h.text), [h], { list: true }) }; }
  if ((m = b.match(/^(.+?)(?:은|는|이|가) (?:뭐야|뭔데|어디야|누구야|뭐지)$/)) && !known(m[1])) { const k = T.key(m[1]), h = T.items.find(i => i.f?.cop && !i.f.neg && / /.test(i.f.s) && i.f.vals.some(v => T.key(v) === k)); if (h) return { q, r: T.reply(`${eun(m[1])} ${ya(h.f.s)}`, [h], { list: true }) }; }
  if (m = b.match(/^(\S+?)(?:이|가) (\S+?)인 (\S+?)(?:은|는|이|가)?(?: .*)?$/)) { const k = T.key(m[2]), h = T.items.find(i => i.f?.cop && i.f.s.endsWith(`의 ${m[1]}`) && i.f.vals.some(v => T.key(v) === k)); if (h) return { q, r: T.reply(`${ya(h.f.s.split('의 ')[0])}! ${speak(h.text)}`, [h], { list: true }) }; }
  // 어느 나라 …? / 무슨 일을 해?
  if (/(어느|무슨|어떤) 나라/.test(b)) { const f = parse(b), k = T.key('나라'); if (f) for (const it of T.about(T.key(f.s))) if (it.toks.some(w => T.key(w) !== T.key(f.s) && isa(T, w, k))) return { q, r: T.reply(speak(it.text), [it]) }; }
  if (m = b.match(/^(.+?)(?:은|는|이|가) (?:무슨 ?일을?|무슨 ?역할을?|어떤 ?일을?|뭘|뭐를?|뭐) ?(?:해|했|한 ?(?:거|사람)|하|하는 ?거야|하는데|하니|하지|맡|하는 ?거니)\S*$/)) { const V0 = T.about(T.key(m[1])).filter(i => !i.f.cop && !/(있|없)(다|어)$|색이? /.test(i.f.p)); if (V0.length) return { q, r: T.reply(V0.slice(-2).map(i => speak(i.text)).join('. ') + '.', V0.slice(-2)) }; }
  // A야 아니면 B야?
  if (m = b.match(/^(.+?)(?:은|는|이|가) (\S+?)(?:이야|야|이니|니|일까)[,?]? (?:아니면 |혹은 |또는 )?(\S+?)(?:이야|야|이니|니|일까)$/)) { const s = m[1], A = [m[2], m[3]].map(x => [x, ask(`${eun(s)} ${ya(x)}?`)]), Y = A.filter(([, r]) => yes(r)); if (Y.length) { const r = Y[0][1]; return { q: `${eun(s)} 뭐야?`, r: { ...r, text: speak(`${eun(s)} ${ya(Y[0][0])}`) + '.' , pick: Y[0][0] } }; } const N = A.filter(([, r]) => r.type === 'answer'); if (known(s)) return { unknown: q, say: `${N.length ? `${N[0][1].text.replace(/^아니, /, '')}. ` : ''}둘 중에 뭔지는 아직 확실히 못 배웠어.` }; }
  if ((m = b.match(/^(.+?)(은|는) (.+?)[,?]? (?:아니면|혹은|또는) (?:(\S+)(?:은|는) )?(.+)$/)) && known(m[1])) { const R = [m[3], m[5]].map(x => ask(`${m[1]}${m[2]} ${x}?`)), y = R.find(yes); if (y) return { q: `${m[1]}${m[2]} 뭐야?`, r: { ...y, text: speak(y.text.replace(/^응! /, '')) + '.', list: true } }; }
  // A랑 B 중에 뭐가 …?
  if (m = b.match(/^(.+?)(?:이랑|랑|와|과|하고) (.+?) ?중(?:에서?는?|에)? (?:뭐가|누가|어느 게|어느 쪽이|어떤 게|어느 것이|뭐|누구) ?(.+)$/)) { const X = [m[1], m[2]], P = m[3].replace(/^(더|가장) /, ''), R = X.map(x => ask(`${eun(x)} ${P}?`)), Y = X.filter((_, i) => yes(R[i])), U = R.filter(yes).flatMap(r => r.used).map(i => T.items.find(x => x.id === i)); if (Y.length === 1) return say(`${ya(Y[0])}! ${speak(R[X.indexOf(Y[0])].text.replace(/^응! /, ''))}.`, U); if (Y.length === 2) return say('둘 다 맞아!', U); return { unknown: q, say: `${rang(X[0])} ${X[1]} 중에 어느 쪽인지는 아직 못 배웠어.` }; }
  // A랑 B는 …?
  const f = parse(b); if (f && (m = f.s.match(/^(\S+?)(?:이랑|랑|와|과|하고|,) (\S+)$/)) && known(m[1]) && known(m[2]) && !DIFFER.test(b)) {
    const X = [m[1], m[2]], R = X.map(x => ask(`${eun(x)} ${f.p}?`)); if (R.every(r => r.type === 'answer')) { const U = R.flatMap(r => r.used).map(i => T.items.find(x => x.id === i)), y = R.map(yes), yn = R.every(r => /^(응!|아니,)/.test(r.text)); if (yn && y[0] && y[1]) return say(`응, 둘 다 맞아! ${R.map(r => speak(r.text.replace(/^응! /, ''))).join('. ')}.`, U); return say(R.map((r, i) => r.text.replace(/^응! /, '').replace(/^아니, /, '')).map(x => speak(x)).join('. ') + '.', U); }
    const i = R.findIndex(r => r.type === 'answer'); if (i >= 0) return { unknown: `${eun(X[1 - i])} ${f.p}`, say: `${R[i].text.replace(/[.]$/, '')}. 그런데 ${eun(X[1 - i])} 아직 안 배워서 모르겠어.`, used: R[i].used };
  }
  // 몇 마리 알아? / 아는 동물 말해 줘 / 포유류에는 누가 있어?
  const cls = w => { for (const c of [w, split(w)[0], w.replace(/(들|들은|들이|들을)$/, ''), w.replace(/(에는|에|엔|의)$/, '')]) { const k = T.key(c), M = members(T, k); if (M.length) return [c, M]; } return null; };
  if (m = b.match(/^(?:아는 |배운 )?(\S+?)(?:은|는|이|가|을|를)? ?몇 ?(마리|개|가지|명|종류|종|곳)(?:나|이나)? ?(?:알아|알고 있어|배웠어|있어|아니)$/)) { const c = cls(m[1]); if (c) return say(`내가 아는 ${eun(c[0])} ${num(c[1].length)}${m[2]}야! ${some(c[1], 3).join(', ')}${c[1].length > 3 ? ' 같은 게 있지' : '를 알아'}.`); }
  if (m = b.match(/^(?:네가 |너가 |티코가 )?(?:아는|배운|기억하는) (\S+?)(?:들)?(?:은|는|을|를|이|가)? ?(?:뭐|다|전부|모두|있|말해|알려|누구|몇).*$/) || b.match(/^(\S+?)(?:에는|에|엔|의|은|는|이|가)? (?:어떤 ?(?:게|것이|것|종류가?)|뭐뭐가?|뭐가|누가|누구누구|종류|종류는|종류가|예시?|예를|다|전부|모두)(?: ?(?:있|뭐|들|알려|말해|좀|보여|어떻).*)?$/)) { const c = cls(m[1]); if (c) return say(`${list(T, c[1], pick([`내가 아는 ${eun(c[0])} `, `${c[0]}에는 `]))}${c[1].length > 8 ? '를 알아' : pick(['!', ' 같은 게 있어'])}.`.replace('!.', '!')); }
  // …하는 동물은 뭐야? / …가 만든 건 뭐야? / …가 사는 곳은 어디야?
  if (m = b.match(/^(.+? )?(\S*[가-힣]) (?!(?:뭐|뭘|뭔|무엇|누구|누가|어디|어떤|알려|말해|있어|찾아|전부|몇|좀))(\S+?)(들)?(?:은|는|이|가|을|를|에는|엔)?(?: (?:뭐|뭘|뭔|무엇|누구|누가|어디|어떤|알려|말해|있|찾|전부|다|몇|좀).*)?$/)) {
    const adn = ((m[1] || '') + m[2]).trim(), N = split(m[3])[0], w1 = adn.split(' '), vb = w1[w1.length - 1]; if (tail(vb) === 4 && !(/^(은|는)$/.test(split(vb)[1]) && (T.vocab().has(split(vb)[0]) || known(split(vb)[0]))) && !/^(같은|다른|어떤|무슨|모든|가장)$/.test(vb) && !T.about(T.key(`${adn} ${N}`)).length) {
      const gen = /^(것|거|건|게|걸|곳|데|사람|이|놈|애|친구|물건|나라)$/.test(N), si = w1.findIndex((w, i) => i < w1.length - 1 && /^(이|가)$/.test(split(w)[1]) && known(w1.slice(0, i).concat(split(w)[0]).join(' ')));
      if (si >= 0) { const s = w1.slice(0, si).concat(split(w1[si])[0]).join(' '), rest = w1.slice(si + 1).join(' '); for (const n of T.chain(s)) for (const it of T.about(n.key)) if (clause(T, rest, it) && !(N === '곳' && !/(에|에서|로)( |$)/.test(it.f.p))) return { q, r: T.reply(speak(n.path.length ? `${eun(s)} ${it.f.p}` : it.text), [...n.path, it]) }; return { unknown: q, say: `그건 아직 안 배웠어. ${s}에 대해 더 가르쳐 줄래?` }; }
      const k = T.key(N), C = gen ? null : members(T, k), hit = T.items.filter(it => it.f && !/의 |가장 /.test(it.f.s) && clause(T, adn, it)); let S = uniq(hit.map(i => i.f.s)); if (C) S = C.length ? S.filter(s => isa(T, s, k)) : S; if (N === '나라') S = S.filter(s => isa(T, s, T.key('나라')));
      if (S.length) { const U = hit.filter(i => S.includes(i.f.s)); if (S.length === 1) return { q, r: { ...T.reply(speak(U[0].text), [U[0]]), text: `${ya(S[0])}! ${speak(U[0].text)}.`, list: true } }; return say(`${list(T, S, '')}${S.length > 8 ? '를 알아.' : '!'}`.replace(/^/, pick(['내가 배운 건 ', ''])), U); }
      if (C?.length || gen && hit.length === 0 && w1.length > 1) return { unknown: q, say: pick([`${adn} ${eun(N === '게' || N === '건' || N === '걸' ? '것' : N)} 아직 안 배웠어. 알려 줄래?`, `음, ${adn} ${jo(N === '게' || N === '건' || N === '걸' ? '것' : N, '이', '가')} 뭔지는 아직 몰라.`]) };
    }
  }
  return null;
}
const DIFFER = /비교|차이|달라|닮|비슷/;

/* ---------- 이어지는 말 ---------- */
const PRON = /^((?:그럼|그러면|근데|그런데|그리고) )?(그는|그가|그녀는|그녀가|그건|그거는|그거|그것은|그게|그것이|걔는|걔|걔가|쟤는|얘는|얘가|얘|그 (?:동물|사람|나라|돌|광물|새|말|낱말|행성|음식|곳|꽃|나무)(?:은|는|이|가)?|거기는?|거긴|그곳은)(?=\s|$|[?])/;
function follow(T, t, c) {                            // 앞 이야기(c)를 보고 빠진 말을 채운다
  const b = bare(t), full = x => x + (/\?/.test(t) || !/[?]$/.test(x) ? '?' : ''); if (!c || !c.s) return null; let m;
  if ((m = b.match(PRON)) && !(m[2] === '그게' && /^그게 (뭐|무슨)/.test(b))) { const js = m[2] === '그가' ? jo(c.s, '이', '가') : /(게|가|이)$/.test(m[2]) && !/^(그건|거긴)/.test(m[2]) ? jo(c.s, '이', '가') : /(은|는|건|긴)$/.test(m[2]) ? eun(c.s) : c.s, rest = b.slice(m[0].length); return rest.trim() ? full(js + rest) : null; }
  const lead = b.replace(/^(그럼|그러면|근데|그런데|그리고) /, '');
  if ((m = lead.match(/^(\S+(?: \S+)?)(은|는)$/)) && c.f && T.key(m[1]) !== T.key(c.s)) { const at = c.f.s.match(/^(.+?)의 (.+)$/) || (z => z && T.about(T.key(`${z[1]}의 ${z[2]}`)).length ? z : null)(c.f.s.match(/^(\S+) (\S+)$/)); const tries = [at && `${m[1]}의 ${eun(at[2])} ${c.f.p}`, `${eun(m[1])} ${c.f.p}`].filter(Boolean); for (const x of tries) if (T.ask(x + '?').type === 'answer') return x + '?'; if (c.f.p) return tries[0] + '?'; }
  if (!parse(lead) && !V.subjects(T, lead.split(' ')[0]).length && /^(어디|언제|뭘|무엇을|어떻게|몇|왜 \S|얼마나)/.test(lead)) return full(`${eun(c.s)} ${lead}`);
  if (!parse(lead) && /\?/.test(t) && lead.split(' ').length < 4 && !/^(뭐|뭘|무엇을) ?(알|배|외|기억)/.test(lead) && !/ (뭐가|누가|무엇이) /.test(lead) && !/^(왜|진짜|정말|누가|누구)/.test(lead)) { const x = `${eun(c.s)} ${lead}?`, f = parse(x); if (f && T.ask(x).type === 'answer') return x; }
  return null;
}
function about(T, t, c, e) {                          // "왜?", "어떻게 알았어?", "누가 가르쳐 줬어?"
  const b = bare(t).replace(/^(그럼|근데|그런데|그걸|그거|그건) /, ''), its = (c?.used || []).map(i => T.items.find(x => x.id === i) || T.lineOf?.(i)).filter(Boolean), who = /누가.*(가르|알려)|누구한테|어디서 ?(배|들|알)|출처/, why = /^(왜|왜 ?그래|왜 ?그런 ?거야|왜 ?그렇게.*|어떻게 ?(알|아).*|진짜|정말|진짜야|정말이야|확실해|근거.*|이유.*|왜요|어째서)$/;
  const W = who.test(b), Y = why.test(b); if (!W && !Y || !its.length) return null; const by = i => e.who(i.rec) || null, src = uniq(its.map(i => by(i) || '')), names = src.filter(Boolean);
  const from = names.length ? `${names.join(', ')}${e.solo ? '가' : jo(names[names.length - 1], '이', '가').slice(names[names.length - 1].length)} 가르쳐 줬어` : '처음부터 알던 기본 상식이야'; if (W) return { say: names.length ? `그건 ${from}!${src.includes('') ? ' 나머지는 처음부터 알던 상식이야.' : ''}` : `그건 ${from}.`, used: c.used };
  const S = its.map(i => `"${i.k === 'qa' ? i.a : speak(i.text)}"`); if (its.length > 1 && !c.list) return { say: `${S.slice(0, 3).join(', ')}라고 배웠거든. 그걸 이어서 생각한 거야!`, used: c.used }; return { say: `${S[0]}라고 배웠어. ${/^왜|이유|어째서/.test(b) ? '왜 그런지까지는 아직 몰라. 아는 게 있으면 알려 줘!' : `${from}. 혹시 틀렸으면 고쳐 줘!`}`, used: c.used };
}

function think(T, raw, ctx, e) {
  const t = clean(raw), b = bare(t); let m = about(T, t, ctx, e); if (m) return m;
  const n = math(t) || words(b); if (n) return { say: n }; const k = clock(b, e); if (k) return { say: k };
  if (/^(너 |넌 |티코야? )?(지금 )?뭐 ?(해|하니|하고 있어|하는 중이야)$/.test(b)) return { say: pick(['배운 것들을 하나씩 떠올리고 있었어! 넌 뭐 해?', '네 질문을 기다리고 있었지! 심심하면 끝말잇기 할래?']) };
  if (/^(너는?|넌|네가|티코는?)? ?(오늘 |요즘 |지금까지 )?(뭘|뭐|무엇을|어떤 걸|아는 ?(게|거|것)|배운 ?(게|거|것)) ?(뭐|다|전부|알아|알고|배웠|외웠|있).*$/.test(b)) { const S = uniq(T.items.filter(i => i.f && !i.rec.seed).map(i => i.f.s)).slice(-8), N = some(['동물', '식물', '우주', '돌과 광물', '나라와 수도', '음식', '역사', '몸', '인공지능', '과학'], 5); return { say: `${S.length ? `${e.solo ? '네가' : '친구들이'} 가르쳐 준 건 ${S.join(', ')}! ` : ''}${S.length ? '그리고 ' : ''}처음부터 ${N.join(', ')} 같은 기본 상식을 알고 있어. 모두 ${num(e.total)}가지야.` }; }
  if (SECRET.test(b)) return { say: '안 돼! 비밀번호나 주소, 전화번호 같은 개인 정보는 나한테도, 채팅에도 알려 주지 마. 다른 사람이 볼 수 있어.' };
  const own = e.personal(t), mine = T.ask(own); if (YOU.test(b) && !(mine.type === 'answer' && mine.used.some(i => { const x = T.items.find(z => z.id === i); return x && !x.rec.seed && /티코/.test(x.text); })) && !V.subjects(T, b.replace(YOU, ' ')).some(s => !/^(인공지능|로봇|챗봇|사람|사람이|프로그램|인터넷|컴퓨터|노래|소리|그림|게임|말|글|이름|문장|생각|이야기|머리|뇌|눈|귀|입|잠|밥|꿈|친구|나라|언어|한국어|영어|숫자|마음|뉴스|시간)$/.test(s)) || /^(누가|언제|어떻게) ?(너|널|티코)|내가 ?(한|했던) ?말.*기억|몇 ?(개|가지)나? ?(알아|배웠어)$|자기 ?소개/.test(b) && !/\S+ 몇 ?(개|가지)/.test(b)) { for (const [re, a] of ME) if (re.test(b.replace(/(^|\s)티코야(?=\s)/, ' ').trim())) return { say: pick(typeof a === 'function' ? a(e) : a), me: true }; }
  if (/^(너는?|넌|티코는) (\S+?)(이야|야|이니|니|맞아|맞지)$/.test(b) && !/뭐|누구|어디|몇|언제/.test(b) && !(mine.type === 'answer' && mine.used.some(i => !T.items.find(x => x.id === i).rec.seed))) return { say: pick(['아니, 나는 티코라는 작은 AI야!', '나는 그게 아니라 AI야. 이름은 티코!']) };
  for (const [re, a] of NO) if (re.test(b) && !(mine.type === 'answer' && mine.used.some(i => T.items.find(x => x.id === i && !x.rec.seed)))) return { say: a, no: true };
  const f = e.like >= .8 ? null : follow(T, own, ctx); let q = f || own; const tp = bare(q).match(/^(.+?)(은|는)$/); if (tp && T.about(T.key(tp[1])).length) q = `${bare(q)} 뭐야?`;
  const s = structure(T, q, ctx); if (s) return s.r ? { q: s.q || q, r: s.r, heard: f ? q : null } : { ...s, heard: f ? q : null };
  return q !== own ? { q, heard: f && q !== `${bare(own)} 뭐야?` && !own.includes(parse(q)?.s) ? q : null } : null;
}

/* "고래 왜 새끼 낳아?" → "고래는 왜 새끼 낳아?", "일본 수도 어디야?" → "일본의 수도는 어디야?" */
const lone = (T, c) => !c?.s || !c.doc && !T.chain(c.s).some(n => /(사람|왕|인물|과학자|화가|장군|작곡가|친구|선생님|동생|언니|오빠|형|누나)$/.test(n.key)); // "누구야?"가 앞 이야기의 인물이 아니라 티코를 묻는 말인지
function addJosa(T, t) {
  if (!isQuestion(t)) return t; const ws = t.trim().split(' '); if (ws.length < 2) return t; const known = s => T.about(T.key(s)).length > 0, bareW = w => !split(w)[1] && /^[가-힣A-Za-z0-9]+$/.test(w);
  if (ws.length > 2 && bareW(ws[0])) for (const a of [ws[1], split(ws[1])[0]]) if (known(`${ws[0]}의 ${a}`)) return `${ws[0]}의 ${eun(a)} ${ws.slice(2).join(' ')}`;
  for (let n = Math.min(3, ws.length - 1); n > 0; n--) { const s = ws.slice(0, n).join(' '); if (bareW(ws[n - 1]) && known(s) && !/^(이야기|얘기|비교|요약)/.test(ws[n]) && !/(줘|말해|알려)/.test(t)) return `${eun(s)} ${ws.slice(n).join(' ')}`; } return t;
}
/* ---------- 한 문장에 든 여러 가지 가르침 나누기 ---------- */
const comp = (l, v, t = 0) => String.fromCharCode(0xac00 + l * 588 + v * 28 + t), dec = c => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? [n / 588 | 0, n % 588 / 28 | 0, n % 28] : null; };
const BI = new Set('춥 덥 맵 가볍 무겁 아름답 귀엽 무섭 어렵 쉽 눕 고맙 뜨겁 차갑 부드럽 두껍 가깝 더럽 즐겁 날카롭 새롭 외롭 시끄럽 어둡 미끄럽 사랑스럽 해롭 까다롭 아쉽'.split(' ')), LOST = { 사: '살', 나: '날', 도: '돌', 다: '달', 아: '알', 우: '울', 노: '놀', 만드: '만들', 거: '걸', 어: '얼', 기: '길', 둥그: '둥글', 머: '멀' };
function plain(st) {                                  // 어간 → 해체: 크 → 커, 살 → 살아, 빠르 → 빨라
  const d = dec(st.slice(-1)), h = st.slice(0, -1); if (!d) return null; const [l, v, t] = d; if (/하$/.test(st)) return h + '해'; if (/[가-힣]스럽$|롭$/.test(st)) return h + comp(l, v) + '워'; if (BI.has(st.split(' ').pop())) return h + comp(l, v) + '워'; if (/^(걷|듣|싣|깨닫)$/.test(st)) return h + comp(l, v, 8) + '어'; if (/(빨갛|노랗|까맣|파랗)$/.test(st)) return h + comp(l, 1); if (/하얗$/.test(st)) return h + comp(l, 3);
  if (t === 20) return st + '어'; if (t) return st + (v === 0 || v === 8 || v === 2 ? '아' : '어'); if (/르$/.test(st) && !/(따르|푸르)$/.test(st) && h) { const p = dec(h.slice(-1)); return h.slice(0, -1) + comp(p[0], p[1], 8) + (p[1] === 0 || p[1] === 8 ? '라' : '러'); }
  if (v === 18) { const p = h && dec(h.slice(-1)); return h + comp(l, p && (p[1] === 0 || p[1] === 8) ? 0 : 4); } const M = { 8: 9, 13: 14, 20: 6, 11: 10 }; return M[v] !== undefined ? h + comp(l, M[v]) : [0, 4, 1, 5, 6].includes(v) ? st : st + '어';
}
const SEQ = /^(타|들|가지|데리|입|보|신|쓰|물|안|업|메|끼|덮|두|놓|지|그리|하)고$/;
function parts(T, text) {
  const f = parse(text); if (!f) return null; const voc = T.vocab(), heads = f.s.match(/^(\S+?)(?:이랑|랑|와|과|하고) (\S+)$/), S = heads && !/의 /.test(f.s) && (voc.has(heads[1]) || voc.has(heads[2])) ? [heads[1], heads[2]] : [f.s], out = [], ws = f.p.split(' '); let cur = [];
  ws.forEach((w, i) => { const last = i === ws.length - 1, nx = ws[i + 1] || ''; let e = null; if (!last && !SEQ.test(w) && !/^(있|싶|나|않|못)/.test(nx)) { let m;
    if (m = w.match(/^(.+?)(이고|이며|이지만|인데)$/)) e = ya(m[2][0] === '이' && voc.has(m[1] + '이') ? m[1] + '이' : m[1]);
    else if ((m = w.match(/^(.+?)(고|며|지만)$/)) && m[1].length) e = !tail(m[1]) && (voc.has(m[1]) || m[1].length > 2 && !/(하|르|리|시|치|우|지|기|키|추|이|크|쁘|프)$/.test(m[1])) ? ya(m[1]) : plain(m[1]);
    else if (m = w.match(/^(.+?)는데$/)) e = /(있|없|었|았|했|[가-힣])$/.test(m[1]) ? plain(LOST[m[1]] || m[1]) : null;
    else if ((m = w.match(/^(.+?)데$/)) && dec(m[1].slice(-1))?.[2] === 4) { const d = dec(m[1].slice(-1)), st = m[1].slice(-1) === '은' && m[1].length > 1 ? m[1].slice(0, -1) : m[1].slice(0, -1) + comp(d[0], d[1]); e = plain(LOST[st] || st); } }
    cur.push(e || w); if (e) { out.push(cur.join(' ')); cur = []; } }); if (cur.length) out.push(cur.join(' ')); if (out.length * S.length < 2 || out.length > 5) return null;
  const L = S.flatMap(s => out.map(p => `${eun(s)} ${p}`)); return L.every(x => parse(x)) ? L : null;
}
/* 일상에서 흔히 쓰는 낱말: 비슷한 다른 말로 잘못 고치지 않는다 */
const COMMON = new Set('시 소설 요약 줄거리 주인공 등장인물 결말 느낌 분위기 내용 본문 문단 제목 거기 여기 저기 그거 이거 저거 그건 이건 걔 얘 쟤 그곳 이곳 비교해줘 설명해줘 알려줘 말해줘 영어 한국어 일본어 중국어 외국어 말 글 문장 이름 나이 생일 친구 엄마 아빠 언니 오빠 누나 형 동생 할머니 할아버지 선생님 가족 학교 집 방 밥 물 잠 꿈 돈 약 병 병원 회사 숙제 공부 시험 점수 선물 노래 음악 그림 사진 영상 게임 영화 책 뉴스 날씨 주식 주가 가격 로또 번호 비밀번호 주소 시간 오늘 내일 어제 모레 주말 아침 점심 저녁 기분 마음 감정 생각 기억 거짓말 실수 인터넷 검색 구글 네이버 유튜브 대답 질문 이야기 비교 차이 이유 방법 뜻 종류 예시 크기 무게 색 모양 맛 냄새 소리 숫자 계산 나라 수도 도시 사람 남자 여자 아이 어른 머리 눈 코 입 귀 손 발 배 신발 옷 가방 전화 컴퓨터 로봇 프로그램 개발 성능 기능 취미 특기 소원'.split(' '));
const common = w => COMMON.has(w) || COMMON.has(split(w)[0]);
const out = { addJosa, lone, plain, LOST, think, common, parts, members, singles, structure, NUMW }; if (node) module.exports = out; else root.TicoMind = out;
})(globalThis);
