#!/usr/bin/env node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;

function getPool() {
  const connectionString = process.env.POSTGRES_URL;
  if (!connectionString) {
    console.error('Falta la variable de entorno POSTGRES_URL');
    process.exit(1);
  }
  const ssl = process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : undefined;
  return new Pool({ connectionString, ssl, max: 1 });
}

async function run() {
  const pool = getPool();
  const migrationsDir = join(process.cwd(), 'db', 'migrations');
  let files = [];
  try {
    files = readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
  } catch (e) {
    console.error('No se pudo leer la carpeta de migraciones:', migrationsDir);
    console.error(e);
    process.exit(1);
  }

  if (files.length === 0) {
    console.log('No hay migraciones para ejecutar.');
    await pool.end();
    return;
  }

  const client = await pool.connect();
  try {
    for (const file of files) {
      const full = join(migrationsDir, file);
      const sql = readFileSync(full, 'utf8');
      console.log(`Ejecutando migración: ${file}`);
      await client.query(sql);
      console.log(`OK: ${file}`);
    }
  } catch (e) {
    console.error('Error ejecutando migraciones:', e);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
