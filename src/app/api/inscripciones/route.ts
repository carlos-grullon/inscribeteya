import { NextResponse } from 'next/server';
import { pool, query } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { tallerId, nombre, email } = body ?? {};

    if (!tallerId || !nombre || !email) {
      return NextResponse.json({ error: 'Faltan campos: tallerId, nombre, email' }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1) Obtener o crear usuario por email (case-insensitive por CITEXT)
      const userRes = await client.query<{ id: number }>(
        `WITH existing AS (
           SELECT id FROM public.usuarios WHERE email = $1
         ), inserted AS (
           INSERT INTO public.usuarios (nombre, email)
           SELECT $2, $1
           WHERE NOT EXISTS (SELECT 1 FROM existing)
           RETURNING id
         )
         SELECT id FROM inserted
         UNION ALL
         SELECT id FROM existing
         LIMIT 1;`,
        [email, nombre]
      );
      const usuarioId = userRes.rows[0]?.id;
      if (!usuarioId) throw new Error('No se pudo obtener/crear el usuario');

      // 2) Insertar inscripción (triggers manejan cupos y validaciones)
      try {
        await client.query(
          `INSERT INTO public.inscripciones (usuario_id, taller_id)
           VALUES ($1, $2)`,
          [usuarioId, Number(tallerId)]
        );
      } catch (e: any) {
        // 23505: unique_violation (usuario ya inscrito)
        if (e?.code === '23505') {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'El usuario ya está inscrito en este taller' }, { status: 409 });
        }
        // 23514: check_violation (sin cupo) lanzado por trigger
        if (e?.code === '23514') {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'No hay cupos disponibles' }, { status: 409 });
        }
        throw e;
      }

      await client.query('COMMIT');
      return NextResponse.json({ ok: true });
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch {}
      throw e;
    } finally {
      client.release();
    }
  } catch (e: any) {
    console.error('Error creando inscripción:', e);
    return NextResponse.json({ error: e.message ?? 'Error desconocido' }, { status: 500 });
  }
}
