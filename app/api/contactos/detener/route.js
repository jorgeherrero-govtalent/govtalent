import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { UUID } from '@/lib/detener';

// POST /api/contactos/detener   body: { operacion }
// Apunta que el usuario ha detenido una verificación o una búsqueda de
// correo. La que esté en marcha lo mira antes de cobrar (lib/detener.js).

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const { data } = await createClient().auth.getUser();
  if (!data?.user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  const { operacion } = await request.json().catch(() => ({}));
  if (!UUID.test(String(operacion || ''))) return NextResponse.json({ error: 'Identificador no válido' }, { status: 400 });
  const { error } = await createAdminClient()
    .from('operaciones_detenidas')
    .upsert({ id: operacion, user_id: data.user.id }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) {
    console.error('[contactos/detener]', error.message);
    return NextResponse.json({ error: 'No se ha podido detener' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
