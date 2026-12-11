'use client';

import EmpresaShell from '../../_components/EmpresaShell';
import OfertaForm from '../../_components/OfertaForm';

/** Crear o editar una oferta dentro del marco del portal de empresas. */
export default function FormularioPagina({ shell, oferta, titulo }) {
  return (
    <EmpresaShell {...shell} seccion="ofertas">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="apc-lab">Mis ofertas</span>
        <h1 className="apc-ink" style={{ fontSize: 26, fontWeight: 500 }}>{titulo}</h1>
      </div>
      <OfertaForm modo="empresa" oferta={oferta} />
    </EmpresaShell>
  );
}
