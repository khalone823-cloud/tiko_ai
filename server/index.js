'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { createHash, timingSafeEqual } = require('crypto');
const { WebSocketServer } = require('ws');
const { Room, cleanName } = require('./room'), store = require('./store')();

const PORT = process.env.PORT || 3000, PUB = path.join(__dirname, '..', 'public'), LIMIT = 200;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const files = new Map(fs.readdirSync(PUB).map(f => ['/' + f, { body: fs.readFileSync(path.join(PUB, f)), type: MIME[path.extname(f)] || 'application/octet-stream' }]));
{ const f = files.get('/index.html'); f.body = Buffer.from(String(f.body).replaceAll('__URL__', (process.env.RENDER_EXTERNAL_URL || '').replace(/[^\w.:/-]/g, ''))); files.set('/', f); }

const server = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  if (p === '/healthz') return res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
  const f = req.method === 'GET' || req.method === 'HEAD' ? files.get(p) : null;
  if (!f) return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('없는 페이지');
  res.writeHead(200, { 'content-type': f.type, 'cache-control': p.endsWith('.png') ? 'public, max-age=86400' : 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }).end(req.method === 'HEAD' ? undefined : f.body);
});

/* ---- 티코는 하나 ---- */
let tico, voice = null; if (process.env.TICO_VOICE !== 'off') voice = new (require('./voice').Voice)(require('./voice.json'));
const KEY = process.env.ADMIN_KEY || '', sha = s => createHash('sha256').update(s).digest();
const isAdmin = k => !!KEY && typeof k === 'string' && k.length < 300 && timingSafeEqual(sha(k.trim()), sha(KEY));

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 3e6 });
class User {
  constructor(ws) { this.ws = ws; this.id = null; this.name = ''; this.admin = false; this.room = null; this.tok = 12; this.at = Date.now(); this.alive = true; }
  raw(s) { if (this.ws.readyState === 1) this.ws.send(s); }
  send(m) { this.raw(JSON.stringify(m)); }
  kick(text) { this.send({ t: 'bye', text }); this.room?.leave(this); this.ws.close(); }
  pass(cost) { const n = Date.now(); this.tok = Math.min(12, this.tok + (n - this.at) / 500); this.at = n; if (this.tok < cost) return false; this.tok -= cost; return true; }
}
function enter(u, m) {
  if (u.room) return;
  const name = cleanName(m.name); if (!name || name === '티코') return u.send({ t: 'err', text: name ? '티코는 내 이름이야! 다른 별명을 써 줘.' : '별명을 적어 줘. 한글, 영어, 숫자를 쓸 수 있어.' });
  if (typeof m.key !== 'string' || !/^[\w-]{16,64}$/.test(m.key)) return u.send({ t: 'err', text: '페이지를 새로 열어 줘.' });
  u.id = sha(m.key).toString('hex').slice(0, 12); u.name = name; u.admin = isAdmin(m.admin);
  for (const x of tico.users) if (x.name === name && x.id !== u.id) return u.send({ t: 'err', text: '지금 같은 별명을 쓰는 친구가 있어. 다른 별명을 써 줘.' });
  if (tico.users.size >= LIMIT && ![...tico.users].some(x => x.id === u.id)) return u.send({ t: 'err', text: '지금은 친구가 너무 많아. 조금 뒤에 다시 와 줘.' });
  const k = m.cache; if (!store.durable && k && typeof k === 'object' && Array.isArray(k.recs)) tico.merge(k);
  tico.join(u);
}
wss.on('connection', ws => {
  const u = new User(ws); ws.on('pong', () => { u.alive = true; }); ws.on('error', () => {}); ws.on('close', () => u.room?.leave(u)); ws.user = u;
  ws.on('message', (buf, bin) => {
    if (bin) return; let m; try { m = JSON.parse(buf); } catch { return; } if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    const go = m.t === 'join';
    if (!u.pass(go ? 3 : m.t === 'bulk' || String(m.text || '').length > 1000 ? 5 : 1)) return u.send(u.room ? { t: 'note', text: '조금만 천천히! 티코가 따라가지 못하고 있어.' } : { t: 'err', text: '조금만 천천히 다시 해 줘.' });
    if (go) return enter(u, m);
    if (m.t === 'admin') { if (u.room && !u.pass(4)) return u.send({ t: 'note', text: '조금 뒤에 다시 해 줘.' }); if (u.room && isAdmin(m.key)) { u.admin = true; u.send({ t: 'admin' }); tico.cast({ t: 'people', people: tico.people() }); } else u.send({ t: 'note', text: KEY ? '열쇠가 맞지 않아.' : '이 서버에는 관리자 열쇠가 없어.' }); return; }
    try { u.room?.handle(u, m); } catch (e) { console.error('처리 오류', m.t, e); u.send({ t: 'note', text: '앗, 문제가 생겼어. 다시 해 줘.' }); }
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.user.alive) { ws.terminate(); continue; } ws.user.alive = false; ws.ping(); } }, 30000).unref();

let ending = false;
async function stop() { if (ending) return; ending = true; server.close(); await tico.flush(); for (const ws of wss.clients) ws.close(1012); await store.close(); process.exit(0); }
process.on('SIGTERM', stop); process.on('SIGINT', stop);

store.init().then(() => store.load('MAIN')).then(d => { tico = new Room('MAIN', d || { recs: [] }, store, voice); server.listen(PORT, () => console.log(`티코가 ${server.address().port}번 포트에서 깨어났어요 (저장: ${process.env.DATABASE_URL ? 'Postgres' : '파일'})`)); }).catch(e => { console.error('저장소를 열 수 없어요:', e.message); process.exit(1); });
