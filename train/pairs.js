/* 사람이 쓴 문답(songys/Chatbot_data, MIT)에서 티코가 쓸 만한 것만 골라 티코 말투로 바꾼다 → server/pairs.json
   node train/pairs.js ChatbotData.csv */
'use strict';
const fs = require('fs'), path = require('path'), { plain, LOST } = require('../server/mind'), { soft } = require('../server/read'), { tail } = require('../server/brain'), { unslang } = require('../server/talk');
const rows = fs.readFileSync(process.argv[2], 'utf8').split('\n').slice(1).map(l => { const m = l.trim().match(/^("(?:[^"]|"")*"|[^,]*),("(?:[^"]|"")*"|[^,]*),(\d)/); return m && [m[1], m[2]].map(x => x.replace(/^"|"$/g, '').replace(/""/g, '"')).concat(m[3]); }).filter(Boolean);
const BADQ = /(술|맥주|소주|혼술|치맥|피맥|숙취|담배|섹|스킨|키스|모텔|임신|자살|죽|혼전|썸|짝남|짝녀|남친|여친|애인|바람|이혼|결혼|연애|헌팅|클럽|주식|코인|대출|빚|살 ?빼|다이어트|살쪄|살찐|살 ?쪘|생리|호구|답정|벌레|극혐|몸무게|성형|욕|교회|종교|대통령|정치|티코)/, BADA = /(저도|제가|저는|저랑|저를|저의|저한테|(^| )제 |저요|(^| )저 |술|맥주|안주|담배|굶|다이어트|칼로리|죽|결혼|연애|애인|사귀|고백|헤어|이별|약 (드|먹)|약을|병원|욕|신을|기도|맞아요\.?$)/;
const J = s => { const c = s.charCodeAt(s.length - 1) - 0xac00; return [s.slice(0, -1), c]; };
function casual(a) {
  const out = []; for (let s of a.split(/(?<=[.!?])\s+/)) {
    const end = (s.match(/[.!?~]+$/) || [''])[0]; s = s.replace(/[.!?~\s]+$/, '').replace(/당신은/g, '너는').replace(/당신의/g, '네').replace(/당신이/g, '네가').replace(/당신을/g, '너를').replace(/당신/g, '너').replace(/본인/g, '너 자신'); if (!s) continue; let m, r = null;
    if (m = s.match(/^(.*?)(\S*)(으세요|세요|셔요|십시오|으십시오)$/)) { let st = m[2]; if (/^(으세요|으십시오)$/.test(m[3])) st = m[2]; if (st === '계' || st === '안녕하') r = null; else { st = st.replace(/드$/, '먹').replace(/주무$/, '자'); if (/마$/.test(st)) r = m[1] + st; else { const c = J(st || 'x')[1] % 28, z = !c && LOST[st] && !/^(가|사|보|하)$/.test(st) ? LOST[st] : st; const p = z && plain(z); r = p ? m[1] + p : null; } } }
    else if (m = s.match(/^(.*[가-힣])(이에요|예요|이예요|에요)$/)) r = m[1] + (m[2] === '이에요' || m[2] === '이예요' || tail(m[1]) ? '이야' : '야'); else if (/죠$/.test(s)) r = s.slice(0, -1) + '지'; else if (/[가-힣]요$/.test(s)) r = s.slice(0, -1); else if (/니다$|시다$/.test(s)) r = /시다$/.test(s) ? null : soft(s); else if (/(어|아|야|지|네|해|자|게)$/.test(s)) r = s;
    if (!r || /(요|니다|세|시)$/.test(r)) return null; out.push(r.replace(/드셔 ?(봐|보면)/g, '먹어 $1').replace(/드릴게/g, '줄게').replace(/보아/g, '봐').replace(/보시([면고는])/g, '보$1').replace(/하시([면고는])/g, '하$1').replace(/말씀/g, '말').replace(/드시([면고는])/g, '먹$1').replace(/자신의/g, '네').replace(/거에$/, '거야').replace(/거 ?이야$/, '거야') + (end.replace(/~/g, '') || '.'));
  } return out.length ? out.join(' ') : null;
}
const seen = new Set(), P = []; let lost = 0; for (const [q, a, l] of rows) { if (l !== '0' || BADQ.test(q) || BADA.test(a) || q.length > 30 || a.length > 60) continue; const c = casual(a); if (c && /(네가네|너네|로봇|시켜드|여보|아가씨|월급|회사)/.test(c)) continue; if (!c) { lost++; continue; } const k = unslang(q).replace(/[\s.!?~]/g, ''); if (seen.has(k + c)) continue; seen.add(k + c); P.push([q.trim(), c]); }
fs.writeFileSync(path.join(__dirname, '../server/pairs.json'), JSON.stringify({ license: 'songys/Chatbot_data, MIT License, Copyright (c) 2018 Youngsook Song', pairs: P })); console.log(P.length, '못 바꾼 말', lost);
if (process.argv[3]) for (let i = 0; i < 70; i++) { const p = P[Math.random() * P.length | 0]; console.log(p.join(' → ')); }
