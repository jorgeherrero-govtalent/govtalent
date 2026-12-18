// Sugerencias para un filtro del buscador de personas. La IA solo ve la
// frase y los filtros: ningún dato de personas. Solo servidor.
import { SECTORES } from './pantalla';

const QUE = {
  cargo: 'cargos o funciones parecidos, tal como saldrían en el cargo de la persona (en castellano, inglés o catalán)',
  especialidad: 'temas o especialidades de esa profesión, como los escribiría la persona en su perfil',
  comision: 'comisiones parlamentarias del Congreso, de los parlamentos autonómicos o del Parlamento Europeo, por su tema («Sanidad», «Transición Ecológica»)',
  sector: `sectores, elegidos SOLO de esta lista y escritos igual: ${Object.keys(SECTORES).join(' | ')}`,
  zona: 'ciudades, provincias o comunidades autónomas',
  organizacion: 'empresas, asociaciones o instituciones reales que encajan con la búsqueda, por su nombre habitual',
};
export const CON_SUGERENCIAS = Object.keys(QUE);

export async function sugerir(campo, frase, actuales) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: 'claude-sonnet-5-5',
      max_tokens: 1000,
      system: `Ayudas a afinar una búsqueda de profesionales en España. Propones hasta 6 valores nuevos para un filtro: ${QUE[campo]}. Que no repitan los que ya hay. Nunca nombres de personas. Respondes solo con una lista JSON de textos: ["…","…"]`,
      messages: [{ role: 'user', content: `Búsqueda: ${frase}\nYa están: ${actuales.join(', ') || 'ninguno'}` }],
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}`);
  const data = await res.json();
  const texto = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  let lista = [];
  try {
    lista = JSON.parse(texto.match(/\[[\s\S]*\]/)?.[0] || '[]');
  } catch {
    lista = [];
  }
  const ya = new Set(actuales.map((x) => x.toLowerCase()));
  return [...new Set((Array.isArray(lista) ? lista : []).map((x) => String(x || '').trim().slice(0, 80)))]
    .filter((x) => x.length > 1 && !ya.has(x.toLowerCase()) && (campo !== 'sector' || SECTORES[x]))
    .slice(0, 6);
}
