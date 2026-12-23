'use strict';
/* 티코의 기억 저장: DATABASE_URL이 있으면 Postgres, 없으면 파일 */
const fs = require('fs/promises'), path = require('path');

function fileStore(dir) {
  const at = c => path.join(dir, c + '.json');
  return {
    durable: !!process.env.DATA_DIR,
    init: () => fs.mkdir(dir, { recursive: true }),
    async load(c) { try { return JSON.parse(await fs.readFile(at(c), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } },
    async save(c, d) { const t = at(c) + '.tmp'; await fs.writeFile(t, JSON.stringify(d)); await fs.rename(t, at(c)); },
    async close() {},
  };
}
function pgStore(url) {
  const { Pool } = require('pg');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || /@dpg-[^./]+[:/]/.test(url);   // Render 내부 주소는 SSL 없이
  const pool = new Pool({ connectionString: url, max: 4, ssl: local || /sslmode=/.test(url) ? undefined : { rejectUnauthorized: true } });
  pool.on('error', e => console.error('DB 연결 오류:', e.message));
  return {
    durable: true,
    init: () => pool.query('create table if not exists tico_rooms (code text primary key, data jsonb not null, updated timestamptz not null default now())'),
    async load(c) { return (await pool.query('select data from tico_rooms where code=$1', [c])).rows[0]?.data ?? null; },
    save: (c, d) => pool.query('insert into tico_rooms(code,data) values($1,$2) on conflict(code) do update set data=excluded.data, updated=now()', [c, JSON.stringify(d)]),
    close: () => pool.end(),
  };
}
module.exports = () => process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : fileStore(process.env.DATA_DIR || process.env.TICO_TMP || path.join(__dirname, '..', 'data'));
