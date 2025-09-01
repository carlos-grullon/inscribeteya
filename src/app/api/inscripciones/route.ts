import { NextResponse } from 'next/server';
import { pool, query } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { tallerId, nombre, email } = body ?? {};

    if (!tallerId || !nombre || !email) {
      return NextResponse.json({ error: 'Faltan campos: tallerId, nombre, email' }, { status: 400 });
    }

    // Validaciones básicas
    const cleanNombre = String(nombre ?? '').trim();
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    if (cleanNombre.length < 3) {
      return NextResponse.json({ error: 'El nombre debe tener al menos 3 caracteres' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ error: 'Email inválido' }, { status: 400 });
    }

    // Canonicalizar email para comparar "parecidos" (Gmail-like): quitar puntos y etiqueta + en el local-part
    function canonEmailParts(e: string) {
      const [localRaw = '', domainRaw = ''] = e.split('@');
      const localNoTag = localRaw.split('+')[0];
      const localCanon = localNoTag.replace(/\./g, '');
      return { localCanon: localCanon.toLowerCase(), domain: domainRaw.toLowerCase() };
    }
    const { localCanon, domain } = canonEmailParts(cleanEmail);

    const client = await pool.connect();
    try {
      // Verificación previa de duplicados por nombre/email "parecido"
      const dupRes = await client.query(
        `SELECT id, nombre, email
         FROM public.usuarios
         WHERE 
           -- nombre igual o que empieza igual (case-insensitive)
           lower(nombre) = lower($1) OR lower(nombre) LIKE lower($1) || '%'
           OR (
             -- email canónico equivalente: mismo dominio y mismo local normalizado
             lower(split_part(email, '@', 2)) = lower($3)
             AND lower(replace(split_part(split_part(email, '@', 1), '+', 1), '.', '')) = lower($2)
           )
         LIMIT 1;`,
        [cleanNombre, localCanon, domain]
      );
      if (dupRes.rows.length > 0) {
        return NextResponse.json(
          { error: 'Ya existe un usuario con nombre o email similar. Usa otro nombre/email.' },
          { status: 409 }
        );
      }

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
        [cleanEmail, cleanNombre]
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
