'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { createHash, randomInt } = require('crypto');
const { WebSocketServer } = require('ws');
const { Room, tidy, cleanName, MAX } = require('./room'), store = require('./store')();

const PORT = process.env.PORT || 3000, PUB = path.join(__dirname, '..', 'public'), LIMIT = 30;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };
const files = new Map(fs.readdirSync(PUB).map(f => ['/' + f, { body: fs.readFileSync(path.join(PUB, f)), type: MIME[path.extname(f)] || 'application/octet-stream' }]));
files.set('/', files.get('/index.html'));

const server = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  if (p === '/healthz') return res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
  const f = req.method === 'GET' || req.method === 'HEAD' ? files.get(p) : null;
  if (!f) return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('없는 페이지');
  res.writeHead(200, { 'content-type': f.type, 'cache-control': p.endsWith('.png') ? 'public, max-age=86400' : 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }).end(req.method === 'HEAD' ? undefined : f.body);
});

/* ---- 교실 관리 ---- */
const rooms = new Map(), ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', CODE = /^[2-9A-HJKMNP-Z]{5}$/;
const newCode = () => Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join('');
function open(code, make) {                           // 같은 방을 동시에 열어도 하나만 만들기
  if (!rooms.has(code)) { const p = (async () => { const d = await store.load(code) || (make ? make() : null); return d ? new Room(d, store) : null; })(); rooms.set(code, p); p.then(r => { if (!r) rooms.delete(code); }, () => rooms.delete(code)); }
  return rooms.get(code);
}
setInterval(async () => { for (const [c, p] of rooms) { const r = await p.catch(() => null); if (!r) continue; if (r.users.size || r.busy) { r.idle = 0; continue; } if (++r.idle > 5 && !r.dirty && !r.saving) rooms.delete(c); else if (r.dirty) r.flush(); } }, 60000).unref();

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1.5e6 });
class User {
  constructor(ws) { this.ws = ws; this.id = null; this.name = ''; this.room = null; this.tok = 12; this.at = Date.now(); this.alive = true; }
  raw(s) { if (this.ws.readyState === 1) this.ws.send(s); }
  send(m) { this.raw(JSON.stringify(m)); }
  kick(text) { this.send({ t: 'bye', text }); this.room?.leave(this); this.ws.close(); }
  pass(cost) { const n = Date.now(); this.tok = Math.min(12, this.tok + (n - this.at) / 500); this.at = n; if (this.tok < cost) return false; this.tok -= cost; return true; }
}
async function enter(u, m) {
  if (u.room || u.entering) return; u.entering = true;
  try {
    const name = cleanName(m.name); if (!name || name === '티코') return u.send({ t: 'err', text: name ? '티코는 내 이름이야! 다른 별명을 써 줘.' : '별명을 적어 줘. 한글, 영어, 숫자를 쓸 수 있어.' });
    if (typeof m.key !== 'string' || !/^[\w-]{16,64}$/.test(m.key)) return u.send({ t: 'err', text: '페이지를 새로 열어 줘.' });
    u.id = createHash('sha256').update(m.key).digest('hex').slice(0, 12); u.name = name; let r;
    if (m.t === 'create') {
      const title = String(m.room || '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 20) || `${name}의 교실`;
      for (let i = 0; i < 9 && !r; i++) { const c = newCode(); if (rooms.has(c) || await store.load(c)) continue; r = await open(c, () => ({ code: c, name: title, host: u.id, recs: [] })); }
      if (!r) throw new Error('방 번호를 만들지 못함'); r.touch();
    } else {
      const c = String(m.code || '').toUpperCase().trim(); if (!CODE.test(c)) return u.send({ t: 'err', text: '교실 번호는 다섯 글자야.' });
      const k = m.cache, good = k && typeof k === 'object' && Array.isArray(k.recs) && Number.isFinite(k.at);
      r = await open(c, good ? () => ({ code: c, name: String(k.name || '되살린 교실').slice(0, 20), host: /^[a-f0-9]{12}$/.test(k.host) ? k.host : u.id, recs: k.recs.slice(0, MAX).map(tidy).filter(Boolean), since: Math.min(k.at, Date.now()) }) : null);
      if (!r) return u.send({ t: 'err', gone: c, text: '그런 교실이 없어. 번호를 다시 확인해 줘.' });
      if (good) r.merge(k);
      if (r.users.size >= LIMIT && ![...r.users].some(x => x.id === u.id)) return u.send({ t: 'err', text: `교실이 꽉 찼어. 한 번에 ${LIMIT}명까지 들어올 수 있어.` });
    }
    if (u.ws.readyState === 1) r.join(u);
  } catch (e) { console.error('입장 오류', e); u.send({ t: 'err', text: '교실을 여는 데 실패했어. 잠시 뒤에 다시 해 봐.' }); }
  finally { u.entering = false; }
}
wss.on('connection', ws => {
  const u = new User(ws); ws.on('pong', () => { u.alive = true; }); ws.on('error', () => {}); ws.on('close', () => u.room?.leave(u)); ws.user = u;
  ws.on('message', (buf, bin) => {
    if (bin) return; let m; try { m = JSON.parse(buf); } catch { return; } if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    const go = m.t === 'create' || m.t === 'join';
    if (!u.pass(m.t === 'create' ? 6 : go ? 2 : m.t === 'bulk' ? 5 : 1)) return u.send(u.room ? { t: 'note', text: '조금만 천천히! 티코가 따라가지 못하고 있어.' } : { t: 'err', text: '조금만 천천히 다시 해 줘.' });
    if (go) return void enter(u, m);
    if (m.t === 'leave') { u.room?.leave(u); return; }
    try { u.room?.handle(u, m); } catch (e) { console.error('처리 오류', m.t, e); u.send({ t: 'note', text: '앗, 문제가 생겼어. 다시 해 줘.' }); }
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.user.alive) { ws.terminate(); continue; } ws.user.alive = false; ws.ping(); } }, 30000).unref();

let ending = false;
async function stop() { if (ending) return; ending = true; server.close(); for (const p of rooms.values()) { const r = await p.catch(() => null); if (r) { clearTimeout(r.st); await r.flush(); } } for (const ws of wss.clients) ws.close(1012); await store.close(); process.exit(0); }
process.on('SIGTERM', stop); process.on('SIGINT', stop);

store.init().then(() => server.listen(PORT, () => console.log(`티코가 ${server.address().port}번 포트에서 깨어났어요 (저장: ${process.env.DATABASE_URL ? 'Postgres' : '파일'})`))).catch(e => { console.error('저장소를 열 수 없어요:', e.message); process.exit(1); });
