import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { origenCareers } from '@/lib/careers/config';

/**
 * Llega desde los correos de AP Careers (lib/careers/correo.js) con el
 * token_hash. verifyOtp abre la sesión y deja las cookies.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get('token_hash');
  const tipo = url.searchParams.get('type');
  const siguiente = url.searchParams.get('next') || '/';
  const origen = origenCareers(request.headers.get('host'));
  const destinoSeguro = siguiente.startsWith('/') && !siguiente.startsWith('//') ? siguiente : '/';

  if (tokenHash && tipo) {
    const supabase = createClient();
    const type = tipo === 'recovery' ? 'recovery' : 'email';
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(`${origen}${destinoSeguro === '/' ? '/' : destinoSeguro}`);
  }
  return NextResponse.redirect(`${origen}/login?aviso=enlace`);
}
