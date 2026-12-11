import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { bajaValida } from '@/lib/careers/avisos';
import { rutasCareers } from '@/lib/careers/sesion';
import { Lockup } from '../_components/Cabecera';

export const dynamic = 'force-dynamic';

/** Baja del resumen semanal de ofertas desde el enlace del correo. */
export default async function Baja({ searchParams }) {
  const { base } = rutasCareers();
  const u = searchParams?.u;
  const valida = bajaValida(u, searchParams?.t);
  if (valida) await createAdminClient().from('careers_miembros').update({ avisos_ofertas: false }).eq('user_id', u);
  return (
    <div className="apc-tech" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: '32px 36px', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <span style={{ background: 'var(--navy)', borderRadius: 8, padding: '12px 14px', alignSelf: 'flex-start' }}>
          <Lockup alto={28} />
        </span>
        <h1 className="apc-ink" style={{ fontSize: 22, fontWeight: 500 }}>{valida ? 'Te has dado de baja' : 'Enlace no válido'}</h1>
        <p style={{ fontSize: 14, lineHeight: 1.6 }}>
          {valida
            ? 'Ya no recibirás el resumen semanal de ofertas. Los correos sobre tus candidaturas te seguirán llegando. Puedes volver a activarlo cuando quieras en «Mi perfil».'
            : 'No hemos podido darte de baja con este enlace. Puedes desactivar el resumen semanal en «Mi perfil».'}
        </p>
        <Link href={`${base}/perfil`} className="apc-btn" style={{ alignSelf: 'flex-start' }}>Ir a mi perfil</Link>
      </div>
    </div>
  );
}
