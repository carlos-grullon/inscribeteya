import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const result = await query('SELECT 1 as ok');
    return NextResponse.json({ ok: result.rows[0]?.ok === 1 });
  } catch (e: any) {
    console.error('DB health error:', e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}