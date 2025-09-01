import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export type Inscrito = {
  id: number;
  nombre: string;
  email: string;
  fecha_inscripcion: string; // ISO
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const tallerId = Number((await params).id);
    if (!tallerId || Number.isNaN(tallerId)) {
      return NextResponse.json({ error: 'Parámetro id inválido' }, { status: 400 });
    }

    const sql = `
      SELECT u.id, u.nombre, u.email, i.fecha_inscripcion
      FROM public.inscripciones i
      JOIN public.usuarios u ON u.id = i.usuario_id
      WHERE i.taller_id = $1
      ORDER BY i.fecha_inscripcion DESC
    `;
    const result = await query<Inscrito>(sql, [tallerId]);
    return NextResponse.json(result.rows);
  } catch (e: any) {
    console.error('Error listando inscritos:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
