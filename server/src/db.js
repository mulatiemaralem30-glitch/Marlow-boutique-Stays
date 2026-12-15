import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';

const srcDir = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(srcDir, '..');

pg.types.setTypeParser(1082, (value) => value);

let pool = null;
let embedded = null;
let kind = 'pglite';

export function databaseKind() {
  return kind;
}

function rowsOf(result) {
  return result.rows;
}

export async function query(sql, params = []) {
  if (pool) return rowsOf(await pool.query(sql, params));
  return rowsOf(await embedded.query(sql, params));
}

export async function withTransaction(fn) {
  if (pool) {
    const client = await pool.connect();
    const tx = {
      query: async (sql, params = []) => rowsOf(await client.query(sql, params)),
    };
    try {
      await client.query('BEGIN');
      const value = await fn(tx);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        /* the connection may already be aborted */
      }
      throw error;
    } finally {
      client.release();
    }
  }

  return embedded.transaction(async (pgTx) => {
    const tx = {
      query: async (sql, params = []) => rowsOf(await pgTx.query(sql, params)),
    };
    return fn(tx);
  });
}

function splitSql(sql) {
  return sql
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function execSql(sql) {
  if (pool) {
    for (const statement of splitSql(sql)) await pool.query(statement);
    return;
  }
  await embedded.exec(sql);
}

export async function initDb() {
  if (pool || embedded) return;
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    kind = 'postgres';
    pool = new pg.Pool({
      connectionString: databaseUrl,
      ssl: /sslmode=require/i.test(databaseUrl) ? { rejectUnauthorized: false } : undefined,
    });
  } else {
    kind = 'pglite';
    const fallbackDir = process.env.VERCEL
      ? path.join(os.tmpdir(), 'marlow-pglite')
      : path.join(serverDir, 'data');
    const dataDir = process.env.DATA_DIR || fallbackDir;
    fs.mkdirSync(dataDir, { recursive: true });
    embedded = new PGlite(dataDir);
    await embedded.waitReady;
  }
  const schema = fs.readFileSync(path.join(srcDir, 'schema.sql'), 'utf8');
  await execSql(schema);
}

export async function closeDb() {
  if (embedded) {
    await embedded.close();
    embedded = null;
  }
  if (pool) {
    await pool.end();
    pool = null;
  }
}
