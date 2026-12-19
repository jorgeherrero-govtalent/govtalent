// Las marcas de un correo (Jorge, 19-12-2026): sobre con «?» delante del que
// es probable, sin «baja» ni «media», y tick azul detrás del verificado.

/** Sobre con una interrogación: correo probable, sin verificar. */
export function IconoProbable({ tam = 22 }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" role="img" aria-label="Correo probable, sin verificar" style={{ flexShrink: 0, display: 'block' }}>
      <title>Correo probable, sin verificar</title>
      <path d="M11.5 8H4.6A1.6 1.6 0 0 0 3 9.6v8.8A1.6 1.6 0 0 0 4.6 20h12.8a1.6 1.6 0 0 0 1.6-1.6V15.500M3.400 9.200 11 14.600l2.200-1.500" fill="none" stroke="#4b4843" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="17.500" cy="7.500" r="6" fill="#3a3a36" />
      <path d="M15.800 6.300a1.750 1.750 0 1 1 2.600 1.500c-.6.350-.9.650-.9 1.250" fill="none" stroke="#fff" strokeWidth="1.350" strokeLinecap="round" />
      <circle cx="17.500" cy="10.700" r=".850" fill="#fff" />
    </svg>
  );
}

/** Tick azul de «verificado». */
export function Verificado({ tam = 18 }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" role="img" aria-label="Correo verificado" style={{ flexShrink: 0, display: 'block' }}>
      <title>Correo verificado</title>
      <path fill="#1d9bf0" d="M12.00 2.80Q15.89 0.02 17.41 4.56Q22.19 4.59 20.75 9.16Q24.60 12.00 20.75 14.84Q22.19 19.41 17.41 19.44Q15.89 23.98 12.00 21.20Q8.11 23.98 6.59 19.44Q1.81 19.41 3.25 14.84Q-0.60 12.00 3.25 9.16Q1.81 4.59 6.59 4.56Q8.11 0.02 12.00 2.80z" />
      <path fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" d="m8.2 12.3 2.6 2.6 5-5.4" />
    </svg>
  );
}

/**
 * Un correo probable o verificado, con su marca. children: el correo, ya con
 * su botón de copiar. debajo: lo que va en la segunda línea (verificar).
 */
export function CorreoConMarca({ verificado, children, debajo = null }) {
  if (verificado) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0, maxWidth: '100%' }}>
        {children}
        <Verificado />
      </span>
    );
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 9, minWidth: 0, maxWidth: '100%', textAlign: 'left' }}>
      <span style={{ paddingTop: 1 }}>
        <IconoProbable />
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 3, minWidth: 0 }}>
        {children}
        <span style={{ fontSize: 12, color: '#6b6b70' }}>Trabajo</span>
        {debajo}
      </span>
    </span>
  );
}
