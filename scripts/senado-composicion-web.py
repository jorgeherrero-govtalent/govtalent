# =====================================================================
# Senado: composición desde el listado alfabético de la web, para el
# arranque de una legislatura, cuando los ficheros de datos abiertos
# (scripts/senado-composicion.py) aún salen vacíos.
#
#   python3 -I scripts/senado-composicion-web.py scripts/datos/senado-xvi-2026-12-23.txt \
#       > sql/159-senado-xvi.sql
#
# Entrada: una línea por senador, «id1|APELLIDOS, NOMBRE|Electo: Lugar», leída
# una vez a mano en el navegador (senado.es bloquea a GovTalent desde Vercel:
# no hay carga automática). Sin grupo, partido, redes ni fecha de alta: los
# pondrá scripts/senado-composicion.py cuando se publiquen los ficheros. El id
# es el mismo (senado:<nombre>), así que se actualizará sobre estas filas.
# =====================================================================
import json, re, sys, unicodedata

LEG, FECHA, TOTAL = 'XVI', '23/12/2026', 267
FUENTE = f'Senado, web oficial ({FECHA})'
MINUS = {'de', 'del', 'la', 'las', 'los', 'y', 'i', 'el', 'en', 'al', 'per', 'por'}

def slug(s):
    return re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()))

def titulo(s, primera=True):
    out = []
    for i, w in enumerate(s.split()):
        lw = w.lower()
        out.append(lw if lw in MINUS and not (primera and i == 0) else '-'.join(p[:1].upper() + p[1:] for p in lw.split('-')))
    return ' '.join(out)

# Apellidos que llevan «Al» y no son la contracción.
PROPIOS = (('Abdeselam al Lal', 'Abdeselam Al Lal'),)

def q(v):
    return 'null' if v is None else "'" + str(v).replace("'", "''") + "'"

# Parlamento que designa → (comunidad, circunscripción que se enseña), como en sql/118.
DESIGNAN = {
    'Parlamento de Andalucía': ('Comunidad Autónoma de Andalucía', 'Andalucía', 'el'),
    'Cortes de Aragón': ('Comunidad Autónoma de Aragón', 'Aragón', 'las'),
    'Junta General del Principado de Asturias': ('Principado de Asturias', 'Asturias', 'la'),
    'Parlamento de las Illes Balears': ('Illes Balears', 'Illes Balears', 'el'),
    'Parlamento de Canarias': ('Comunidad Autónoma de Canarias', 'Canarias', 'el'),
    'Parlamento de Cantabria': ('Comunidad Autónoma de Cantabria', 'Cantabria', 'el'),
    'Cortes de Castilla y León': ('Comunidad Autónoma de Castilla y León', 'Castilla y León', 'las'),
    'Cortes de Castilla-La Mancha': ('Comunidad Autónoma de Castilla-La Mancha', 'Castilla-La Mancha', 'las'),
    'Parlamento de Cataluña': ('Comunidad Autónoma de Cataluña', 'Cataluña', 'el'),
    'Corts Valencianes': ('Comunitat Valenciana', 'Comunitat Valenciana', 'les'),
    'Asamblea de Extremadura': ('Comunidad Autónoma de Extremadura', 'Extremadura', 'la'),
    'Parlamento de Galicia': ('Comunidad Autónoma de Galicia', 'Galicia', 'el'),
    'Parlamento de La Rioja': ('Comunidad Autónoma de La Rioja', 'La Rioja', 'el'),
    'Asamblea de Madrid': ('Comunidad de Madrid', 'Madrid', 'la'),
    'Asamblea Regional de Murcia': ('Comunidad Autónoma de la Región de Murcia', 'Murcia', 'la'),
    'Parlamento de Navarra': ('Comunidad Foral de Navarra', 'Navarra', 'el'),
    'Parlamento Vasco': ('Comunidad Autónoma del País Vasco', 'País Vasco', 'el'),
}
# La web dice «Electo» de María Esther Hernández Marrero.
SEXO = {'17725': 'M'}

filas = []
for l in open(sys.argv[1], encoding='utf-8'):
    if not l.strip():
        continue
    id1, nom, proc = l.rstrip('\n').split('|')
    ap, n = nom.split(', ')
    m = re.fullmatch(r'(Elect|Designad)([oa]): (.+)', proc)
    if not m:
        sys.exit(f'Procedencia no reconocida: {l}')
    lugar = m[3]
    datos = {'procedencia': 'Designado' if m[1] == 'Designad' else 'Electo'}
    circ = lugar
    if m[1] == 'Designad':
        com, circ, art = DESIGNAN[lugar]
        datos.update(designado_por=lugar, designado_por_texto=f'{art} {lugar}', comunidad=com)
    nombre = titulo(n) + ' ' + titulo(ap, primera=False)
    apnom = titulo(ap) + ', ' + titulo(n)
    for mal, bien in PROPIOS:
        nombre, apnom = nombre.replace(mal, bien), apnom.replace(mal, bien)
    filas.append((
        'senado:' + slug(nombre), 'senado', LEG, nombre, apnom, 'senado-' + slug(nombre),
        None, SEXO.get(id1) or ('M' if m[2] == 'a' else 'H'), circ, datos, id1,
        f'https://www.senado.es/web/composicionorganizacion/senadores/composicionsenado/fichasenador/index.html?id1={id1}&legis=16',
    ))

import hashlib
clave = '\n'.join(sorted('|'.join([f[0], f[3], f[4], f[5], f[7], f[8], f[10], f[9]['procedencia'], f[9].get('designado_por_texto', ''), f[9].get('comunidad', '')]) for f in filas))
sys.stderr.write(f'{len(filas)} senadores, md5 {hashlib.md5(clave.encode()).hexdigest()}\n')

if len(filas) != TOTAL or len({f[0] for f in filas}) != TOTAL:
    sys.exit(f'Se esperaban {TOTAL} senadores distintos y hay {len(filas)}')

print(f"""-- =====================================================================
-- 159. Senado: composición de la {LEG} Legislatura (constituida el {FECHA})
--
-- GENERADO por scripts/senado-composicion-web.py con el listado de la web
-- del Senado del {FECHA}: {TOTAL} senadores, sin grupo (los grupos aún no se
-- han constituido). No editar a mano: regenerar. Los senadores y grupos de
-- la XV que no repiten quedan inactivos, sin borrarse; quien repite conserva
-- ficha, correo y redes, y pierde el grupo y el partido hasta que se publiquen.
-- Se puede ejecutar más de una vez, pero NO después de cargar los grupos.
-- =====================================================================
begin;

update public.ccaa_grupos set activo = false, n_diputados = 0 where parlamento = 'senado' and legislatura <> '{LEG}';

insert into public.ccaa_diputados (id, parlamento, legislatura, nombre, apellidos_nombre, slug, grupo_id, sexo, circunscripcion, datos, id_fuente, url_ficha, activo, fuente, fuente_fecha, updated_at) values""")
print(',\n'.join('  (' + ', '.join(q(json.dumps(v, ensure_ascii=False)) + '::jsonb' if isinstance(v, dict) else q(v) for v in f) + f", true, {q(FUENTE)}, now(), now())" for f in filas))
print("""on conflict (id) do update set legislatura = excluded.legislatura, nombre = excluded.nombre, apellidos_nombre = excluded.apellidos_nombre, grupo_id = null, sexo = excluded.sexo, circunscripcion = excluded.circunscripcion, datos = excluded.datos || case when ccaa_diputados.datos ? 'redes' then jsonb_build_object('redes', ccaa_diputados.datos->'redes') else '{}'::jsonb end, id_fuente = excluded.id_fuente, url_ficha = excluded.url_ficha, fecha_alta = null, activo = true, fuente = excluded.fuente, fuente_fecha = now(), updated_at = now();
""")
print(f"update public.ccaa_diputados set activo = false, updated_at = now() where parlamento = 'senado' and activo and legislatura <> '{LEG}';\n\ncommit;")
