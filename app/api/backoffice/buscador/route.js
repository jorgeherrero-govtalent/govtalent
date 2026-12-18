// =====================================================================
// BACKOFFICE: el buscador unificado, para validarlo antes de diseñarlo
// app/api/backoffice/buscador/route.js
//
//   GET                                       página de prueba, sin diseño
//   POST { accion: 'buscar', frase, pagina }  20 créditos de Coresignal por página (40 con socios y directores)
//   POST { accion: 'correo', persona }        1 crédito de FullEnrich si lo encuentra
//   POST { accion: 'recoger', id, persona }   no gasta
//   POST { accion: 'ficha', id }              20 créditos de Coresignal
//
// Solo platform_admin, porque gasta créditos que aún no se cobran a nadie.
// La lógica está en lib/buscador; esto se sustituye por la pantalla de verdad.
// =====================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { buscar } from '@/lib/buscador';
import { leerPersona, pedirCorreo, recoger } from '@/lib/buscador/correo';
import { ficha } from '@/lib/fuentes/coresignal';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';
export const maxDuration = 120;

async function requireSuperadmin() {
  const supabase = createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return null;
  const { data: profile } = await supabase.from('users').select('role').eq('id', authData.user.id).single();
  return profile?.role === 'platform_admin' ? authData.user : null;
}

const json = (cuerpo, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request) {
  const origen = request.headers.get('origin');
  if (!origen || !URL.canParse(origen) || new URL(origen).host !== request.headers.get('host')) return json({ error: 'Origen no válido' }, 403);
  if (!(await requireSuperadmin())) return json({ error: 'No autorizado' }, 403);
  const body = await request.json().catch(() => ({}));
  try {
    if (body.accion === 'buscar') {
      const frase = String(body.frase || '').trim();
      if (frase.length < 3 || frase.length > 500) return json({ error: 'Escribe a quién buscas' }, 400);
      const pagina = Math.min(50, Math.max(1, Math.floor(Number(body.pagina) || 1)));
      return json(await buscar(createAdminClient(), frase, { pagina }));
    }
    if (body.accion === 'ficha') {
      if (!/^\d{1,15}$/.test(String(body.id))) return json({ error: 'Identificador no válido' }, 400);
      const { persona, cabeceras } = await ficha(body.id);
      return json({ persona, creditos: 20, quedan: cabeceras['x-credits-remaining'] ?? null });
    }
    const persona = leerPersona(body.persona);
    if (!persona) return json({ error: 'Faltan el nombre completo o la organización' }, 400);
    if (body.accion === 'correo') return json(await pedirCorreo(createAdminClient(), persona));
    if (body.accion === 'recoger') {
      if (!/^[\w-]{8,64}$/.test(String(body.id))) return json({ error: 'Identificador no válido' }, 400);
      return json(await recoger(body.id, persona));
    }
    return json({ error: 'Acción desconocida' }, 400);
  } catch (e) {
    console.error('[backoffice/buscador]', e.message);
    return json({ error: e.message }, 502);
  }
}

const PAGINA = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Buscador unificado, prueba</title>
<style>body{font:15px/1.5 system-ui;max-width:1200px;margin:32px auto;padding:0 16px;color:#111}h1{font-size:22px}textarea{width:100%;box-sizing:border-box;font:inherit;padding:8px}button{font:inherit;padding:6px 12px;cursor:pointer}table{border-collapse:collapse;width:100%;margin-top:16px}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}small{color:#555}pre{white-space:pre-wrap;background:#f5f5f5;padding:12px}.c{white-space:nowrap}</style>
<body><h1>Buscador unificado</h1><p>Página de prueba, sin diseño. Cada búsqueda que sale de GovTalent gasta 20 créditos de Coresignal (40 si pides socios y directores a la vez); cada correo encontrado, 1 de FullEnrich.</p>
<form id="f"><textarea id="q" rows="2" required minlength="3" maxlength="500" placeholder="Directores de asuntos públicos de energéticas en Madrid"></textarea><p><button id="b">Buscar</button></p></form>
<p id="estado" role="status"></p><div id="tabla"></div><p><button id="mas" hidden>Cargar más de fuera (20 o 40 créditos)</button></p>
<p><button id="copiar" hidden>Copiar el resultado para Claude</button></p><div id="ficha"></div>
<script>
const $=(i)=>document.getElementById(i);let frase='',pagina=1,todo=[],ultimo=null;
const pedir=async(c)=>{const r=await fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(c)});const j=await r.json().catch(()=>({error:'Respuesta no válida ('+r.status+')'}));if(j.error)throw new Error(j.error);return j};
const el=(t,x,p)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(p)p.append(e);return e};
function celda(tr,a,b){const td=el('td',a||'',tr);if(b){el('br',null,td);el('small',b,td)}return td}
function pintar(){const z=$('tabla');z.replaceChildren();if(!todo.length)return;const t=el('table',null,z),h=el('tr',null,t);['Persona','Organización','Por qué encaja','De dónde sale','Correo',''].forEach(x=>el('th',x,h));
todo.forEach(p=>{const tr=el('tr',null,t);const a=celda(tr,p.nombre,p.cargo);if(p.cargoEnGovTalent){el('br',null,a);el('small','En GovTalent: '+p.cargoEnGovTalent,a)}celda(tr,p.organizacion,[p.unidad,p.ubicacion].filter(Boolean).join(', '));celda(tr,(p.porQue||[]).join('. '));const o=celda(tr,p.origenes.join(' y '));if(p.linkedin&&p.linkedin.startsWith('https://')){el('br',null,o);const l=el('a','LinkedIn',o);l.href=p.linkedin;l.target='_blank';l.rel='noopener noreferrer'}
const c=el('td',null,tr);c.className='c';const ver=()=>{c.replaceChildren();if(p.email){el('span',p.email,c);el('br',null,c);el('small',p.estadoCorreo||'De GovTalent',c)}else if(p.estadoCorreo)el('small',p.estadoCorreo,c);else{const b=el('button','Buscar correo',c);b.onclick=async()=>{b.disabled=true;b.textContent='Buscando…';try{let r=await pedir({accion:'correo',persona:p});for(let i=0;r.estado==='pendiente'&&i<12;i++){await new Promise(k=>setTimeout(k,i?30000:20000));r=await pedir({accion:'recoger',id:r.id,persona:p})}if(r.estado==='pendiente')throw new Error('Sigue buscando. Prueba más tarde.');p.email=r.email||null;p.estadoCorreo=(r.estado==='verificado'?'Verificado. ':r.estado==='probable'?'Probable. ':'No encontrado. ')+(r.motivo||'')}catch(e){p.estadoCorreo='Error: '+e.message}ver()}}};ver();
const d=el('td',null,tr);if(p.idFuera){const b=el('button','Ficha (20 créditos)',d);b.onclick=async()=>{b.disabled=true;try{const r=await pedir({accion:'ficha',id:p.idFuera});const f=$('ficha');f.replaceChildren();el('h2',r.persona.nombre,f);if(r.persona.foto&&r.persona.foto.startsWith('https://')){const i=el('img',null,f);i.src=r.persona.foto;i.alt='';i.width=96;i.referrerPolicy='no-referrer'}el('pre',r.persona.puestos.map(x=>(x.desde||'?')+' a '+(x.hasta||(x.actual?'hoy':'?'))+': '+(x.cargo||'')+', '+(x.organizacion||'')).join('\\n')+'\\n\\n'+r.persona.formacion.map(x=>(x.titulo||'')+', '+(x.centro||'')).join('\\n')+'\\n\\nCréditos que quedan: '+r.quedan,f);f.scrollIntoView()}catch(e){alert(e.message)}b.disabled=false}}})}
async function buscar(){$('b').disabled=$('mas').disabled=true;$('estado').textContent='Buscando…';try{const r=await pedir({accion:'buscar',frase,pagina});ultimo=r;todo=pagina===1?r.personas:[...todo,...r.personas.filter(p=>!todo.some(q=>(p.idFuera&&q.idFuera===p.idFuera)||(p.id&&q.id===p.id)))];const t=r.totales;$('estado').textContent=[r.resumen,'Dentro de GovTalent: '+t.dentro+'. Fuera: '+(t.fuera>=1000?'1.000 o más':t.fuera)+'. En las dos: '+t.enLasDos+'. Descartadas o repetidas: '+t.descartadas+'.','Créditos gastados: '+r.creditos+(r.quedan!=null?', quedan '+r.quedan:'')+'.',...r.avisos].filter(Boolean).join(' ');pintar();$('mas').hidden=!r.hayMas;$('copiar').hidden=false}catch(e){$('estado').textContent='Error: '+e.message}$('b').disabled=$('mas').disabled=false}
$('f').onsubmit=(e)=>{e.preventDefault();frase=$('q').value.trim();pagina=1;todo=[];$('ficha').replaceChildren();pintar();buscar()};
$('mas').onclick=()=>{pagina++;buscar()};
$('copiar').onclick=async()=>{await navigator.clipboard.writeText(JSON.stringify({frase,...ultimo,personas:todo.map(({email,telefono,...p})=>({...p,tieneCorreo:!!email}))}));$('copiar').textContent='Copiado'};
</script></body></html>`;

export async function GET() {
  if (!(await requireSuperadmin())) return json({ error: 'No autorizado' }, 403);
  return new NextResponse(PAGINA, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });
}
