// src/lib/db.ts
import 'dotenv/config'; // Carga variables desde .env en entorno Node (API/SSR)
import { Pool, type QueryResult, type QueryResultRow } from 'pg';

declare global {
  // eslint-disable-next-line no-var
  var _pgPool: Pool | undefined;
}

function createPool() {
  const connectionString = process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new Error('Falta la variable POSTGRES_URL');
  }

  const ssl =
    process.env.POSTGRES_SSL === 'true'
      ? { rejectUnauthorized: false }
      : undefined;

  return new Pool({
    connectionString,
    ssl,
    max: 10, // ajusta según carga
    idleTimeoutMillis: 30_000,
  });
}

// Reusar en dev; nuevo en prod
export const pool = global._pgPool ?? createPool();
if (process.env.NODE_ENV !== 'production') global._pgPool = pool;

export async function query<R extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: any[]
): Promise<QueryResult<R>> {
  const res = await pool.query<R>(text, params);
  return res;
}