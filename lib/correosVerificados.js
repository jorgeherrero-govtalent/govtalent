// Los correos que alguien ha verificado ya en su servidor (sql/87): valen
// para todos. { persona_id: email }. Solo servidor.
export async function correosVerificados(admin, ids = null) {
  const out = {};
  for (let i = 0; i < (ids ? ids.length : 1); i += 500) {
    let q = admin.from('correos_verificados').select('persona_id, email').eq('resultado', 'ok').not('email', 'is', null);
    q = ids ? q.in('persona_id', ids.slice(i, i + 500)) : q.limit(10000);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    for (const v of data || []) out[v.persona_id] = v.email;
  }
  return out;
}
