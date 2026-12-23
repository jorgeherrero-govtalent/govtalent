import { LEGISLATURA, CONSTITUCION_CORTES } from '@/lib/legislatura';

/**
 * El aviso de cambio de legislatura, encima de las pestañas del Congreso
 * (maqueta A, 23-12-2026). El texto vale antes y después de la sesión
 * constitutiva: lo que se ve es la legislatura anterior hasta que se carga
 * la nueva y LEGISLATURA.disuelta vuelve a null.
 */
export default function EstadoLegislatura() {
  if (!LEGISLATURA.disuelta) return null;
  return (
    <div className="card" style={{ padding: 16, marginBottom: 14 }}>
      <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>
        Las nuevas Cortes se constituyen el {CONSTITUCION_CORTES.fecha.split('-').reverse().join('/')}
      </div>
      <p style={{ margin: 0, fontSize: 12.5, color: '#6b6860', lineHeight: 1.55 }}>
        Los datos que ves son de la {LEGISLATURA.romana} Legislatura. Los diputados de la {CONSTITUCION_CORTES.romana} se cargarán en cuanto el
        Congreso los publique; los grupos y las comisiones, cuando se constituyan.
      </p>
    </div>
  );
}
