'use strict';
/* 웹에서 찾아보기: 한국어 위키백과의 공식 API를 쓴다. 열쇠(API 키)가 필요 없다. */
const { Tico, bare } = require('./brain'), { pack, docAsk } = require('./read'), F = require('./find');
const API = 'https://ko.wikipedia.org/w/api.php', NAME = '위키백과', KEEP = 300, cache = new Map();
const WH = /(언제|어디|누가|누구를|얼마|몇|왜|어떻게)/, squash = s => bare(s).toLowerCase().replace(/[\s·\-_()]/g, '');
async function get(params, fetcher) {
  const u = `${API}?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params })}`, r = await fetcher(u, { headers: { 'User-Agent': 'TicoBot/1.0 (https://github.com/khalone823-cloud/tiko_ai)', Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw Object.assign(new Error(`위키백과 응답 ${r.status}`), { busy: r.status === 429 || r.status >= 500 }); return r.json();
}
/* 찾는 말과 정말 상관있는 글인지: 제목에 있거나, 첫머리에 나와야 한다 */
function pick(pages, term) {
  const k = squash(term), ks = bare(term).split(' ').map(squash).filter(x => x.length > 1), L = (pages || []).filter(p => p.extract && p.extract.trim().length > 20 && !p.missing && !(p.pageprops && 'disambiguation' in p.pageprops)).sort((a, b) => (a.index || 0) - (b.index || 0));
  const base = p => squash(p.title.replace(/\s*\(.*\)$/, '')), head = p => squash(p.extract.slice(0, 400));
  return L.find(p => squash(p.title) === k) || L.find(p => base(p) === k) || L.find(p => head(p).includes(k) && (squash(p.title).includes(k) || k.includes(base(p)))) || L.find(p => head(p).slice(0, 150).includes(k)) || (ks.length > 1 && L.find(p => ks.every(x => (squash(p.title) + head(p)).includes(x)))) || null;
}
/* → { title, url, text(짧은 답), full(외울 글) } 또는 null */
async function search(T, q, fetcher = fetch) {
  const key = bare(q); if (cache.has(key)) return cache.get(key); let hit = null;
  for (const term of F.terms(T, q)) {
    const j = await get({ generator: 'search', gsrsearch: term, gsrlimit: '5', gsrnamespace: '0', prop: 'extracts|info|pageprops', ppprop: 'disambiguation', exintro: '1', explaintext: '1', exlimit: '5', inprop: 'url' }, fetcher); const p = pick(j.query?.pages, term); if (!p) continue;
    const src = F.link({ url: p.fullurl || p.canonicalurl || `https://ko.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`, title: `${NAME} - ${p.title}` }); if (!src || !/^https:\/\/ko\.wikipedia\.org\//.test(src.url)) continue;
    const intro = p.extract.trim(); hit = { title: p.title, src, text: F.gist(intro), full: `${p.title}\n${intro.slice(0, 4000)}`, exact: true };
    if (WH.test(q)) {                                 // "언제 태어났어?"처럼 콕 집어 물으면 본문을 읽고 답을 찾는다
      hit.exact = false; try { const f = await get({ pageids: String(p.pageid), prop: 'extracts', explaintext: '1', exlimit: '1' }, fetcher), body = (f.query?.pages?.[0]?.extract || intro).split(/\n== ?(?:같이 보기|각주|참고 문헌|외부 링크)/)[0].slice(0, 16000); const a = readFor(`${p.title}\n${body}`, q, p.title); if (a) { hit.text = a; hit.exact = true; } } catch (e) { if (e.busy) throw e; } }
    break;
  }
  cache.set(key, hit); if (cache.size > KEEP) cache.delete(cache.keys().next().value); return hit;
}
function readFor(text, q, title) {
  const t = new Tico(), pk = pack(t, text, 'web'); if (!pk) return null; t.load(pk.parts.map((r, i) => ({ ...r, id: 'web' + i, t: 0 })));
  const d = docAsk(t, /[?？]$/.test(q) ? q : q + '?', { doc: 'web', s: title }); return d && !d.miss && d.say ? d.say : null;
}
module.exports = { search, NAME, pick, cache };
