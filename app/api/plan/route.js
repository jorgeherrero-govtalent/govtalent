import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { planCuenta } from '@/lib/planCuenta';

// GET /api/plan — el plan de quien pregunta, para el menú lateral y
// Configuración › Plan (lib/planCuenta.js).

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

export async function GET() {
  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  const datos = await planCuenta(createAdminClient(), authData.user.id);
  if (!datos) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
  return NextResponse.json(datos, { headers: { 'Cache-Control': 'no-store' } });
}
