import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export type Taller = {
  id: number;
  nombre: string;
  cupo_maximo: number;
  cupo_disponible: number;
  inscritos: number;
};

export async function GET() {
  try {
    const sql = `
      SELECT 
        t.id,
        t.nombre,
        t.cupo_maximo,
        t.cupo_disponible,
        (t.cupo_maximo - t.cupo_disponible) AS inscritos
      FROM public.talleres t
      ORDER BY t.nombre ASC
    `;
    const result = await query<Taller>(sql);
    return NextResponse.json(result.rows);
  } catch (e: any) {
    console.error('Error listando talleres:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
