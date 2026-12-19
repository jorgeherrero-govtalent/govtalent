// «Detener» al verificar o buscar un correo (sql/153). El navegador manda el
// trabajo con un identificador y, si se detiene, avisa aparte. El servidor lo
// mira antes de cobrar y antes de cada paso caro: lo detenido no cuesta nada.

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Servidor: ¿lo ha detenido este usuario? */
export async function estaDetenida(admin, userId, operacion) {
  if (!UUID.test(String(operacion || ''))) return false;
  const { data, error } = await admin.from('operaciones_detenidas').select('id').eq('id', operacion).eq('user_id', userId).maybeSingle();
  if (error) console.error('[detener]', error.message);
  return !!data;
}

/** Navegador: pide que se detenga. false si no ha llegado. */
export async function pedirDetener(operacion) {
  try {
    const r = await fetch('/api/contactos/detener', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operacion }),
    });
    return r.ok;
  } catch {
    return false;
  }
}
