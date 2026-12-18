import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { fotosDelDirectorio } from '@/lib/fotosDirectorio';

// GET /api/directorio/fotos → { fotos: { <persona_id>: <url> } }
//
// Las fotos de las personas del directorio: las oficiales de cada
// institución y las guardadas con la extensión (lib/fotosDirectorio.js).
// Son unas 2.000, así que se piden todas de una vez y la tabla, las fichas
// y «Buscar personas» las cruzan por id (components/FotoPersona.js).

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData?.user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  const fotos = await fotosDelDirectorio(createAdminClient());
  return NextResponse.json({ fotos }, { headers: { 'Cache-Control': 'private, max-age=60' } });
}
