import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { puedeVerContactos } from '@/lib/accesoContactos';
import { correosVerificados } from '@/lib/correosVerificados';

// GET /api/contactos/verificados → { correos: { persona_id: email } }
// Los correos verificados en su servidor, para la Base de datos. Solo con el
// Directorio.

export const dynamic = 'force-dynamic';

export async function GET() {
  const { data } = await createClient().auth.getUser();
  if (!data?.user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  const admin = createAdminClient();
  if (!(await puedeVerContactos(admin, data.user.id))) return NextResponse.json({ error: 'Es del Directorio, que se contrata aparte' }, { status: 403 });
  try {
    return NextResponse.json({ correos: await correosVerificados(admin) }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('[contactos/verificados]', e.message);
    return NextResponse.json({ error: 'No se pudieron cargar' }, { status: 500 });
  }
}
