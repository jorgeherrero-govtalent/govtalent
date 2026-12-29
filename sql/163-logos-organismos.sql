-- 163: logos de Organismos y reguladores (29-12-2026).
--
-- Mismo modelo que sql/138: la edge function logos-directorio con
--   POST {"tabla":"age_units","limite":40}
-- saca el logo de la web oficial de cada organismo (columna web) y lo guarda
-- en directorio-logos como age-<dir3_code>.<ext>. Si la web no declara un
-- icono usable, logo_fuente lleva la dirección directa de la imagen oficial.
-- Sin logo, la pantalla enseña las iniciales.

alter table public.age_units
  add column if not exists web         text,
  add column if not exists logo_fuente text,
  add column if not exists logo_url    text,
  add column if not exists logo_origen text,
  add column if not exists logo_hash   text,
  add column if not exists logo_fecha  timestamptz;

update public.age_units u set web = v.web
from (values
  ('EA0022336', 'www.aica.gob.es'),
  ('EA0044067', 'www.aemps.gob.es'),
  ('GT-AEPD', 'www.aepd.es'),
  ('EA0043127', 'www.aesan.gob.es'),
  ('EA0054627', 'aesia.digital.gob.es'),
  ('EA0052052', 'www.aee.gob.es'),
  ('EA0045628', 'www.aecid.es'),
  ('EA0040819', 'www.boe.es'),
  ('EA0022002', 'celad.culturaydeporte.gob.es'),
  ('EA0041268', 'www.csic.es'),
  ('EA0041187', 'www.aei.gob.es'),
  ('EA0043299', 'www.aemet.es'),
  ('E04865601', 'www.seguridadaerea.gob.es'),
  ('E04978901', 'www.seguridadferroviaria.es'),
  ('EA0045288', 'www.aneca.es'),
  ('GT-BDE', 'www.bde.es'),
  ('EA0019768', 'www.bne.es'),
  ('E00131802', 'www.cej-mjusticia.es'),
  ('EA0040767', 'www.cepc.gob.es'),
  ('E00125801', 'www.cedex.es'),
  ('EA0040772', 'www.cis.es'),
  ('EA0038898', 'www.cem.es'),
  ('EA0042931', 'www.cnmc.es'),
  ('EA0042970', 'www.cnmv.es'),
  ('EA0023053', 'www.cmtabacos.es'),
  ('EA0043414', 'www.chcantabrico.es'),
  ('EA0043420', 'www.chduero.es'),
  ('EA0043433', 'www.chebro.es'),
  ('EA0043519', 'www.chguadalquivir.es'),
  ('EA0043744', 'www.chguadiana.es'),
  ('EA0043776', 'www.chj.es'),
  ('EA0043782', 'www.chminosil.es'),
  ('EA0043800', 'www.chsegura.es'),
  ('EA0043828', 'www.chtajo.es'),
  ('GT-CSN', 'www.csn.es'),
  ('EA0040111', 'www.consejodetransparencia.es'),
  ('EA0041789', 'www.ces.es'),
  ('E00122806', 'www.csd.gob.es'),
  ('EA0023288', 'www.zec.es'),
  ('EA0023430', 'www.rtve.es'),
  ('EA0046214', 'www.enresa.es'),
  ('EA0022362', 'www.fega.gob.es'),
  ('EA0045705', 'www.cervantes.es'),
  ('EA0042907', 'www.icac.gob.es'),
  ('EA0042807', 'www.injuve.es'),
  ('EA0043203', 'www.inmujeres.gob.es'),
  ('EA0043088', 'www.imserso.es'),
  ('EA0042627', 'www.isciii.es'),
  ('EA0038886', 'www.tourspain.es'),
  ('EA0040116', 'www.inap.es'),
  ('EA0044387', 'www.incibe.es'),
  ('EA0042823', 'www.ine.es'),
  ('EA0044127', 'ingesa.sanidad.gob.es'),
  ('EA0042131', 'www.seg-social.es'),
  ('EA0019807', 'www.inaem.gob.es'),
  ('EA0041501', 'www.insst.es'),
  ('E00116401', 'www.inta.es'),
  ('EA0046208', 'www.transicionjusta.gob.es'),
  ('EA0042194', 'www.seg-social.es'),
  ('E00130201', 'www.dgt.es'),
  ('GT-MAN', 'www.man.es'),
  ('EA0021786', 'www.museoreinasofia.es'),
  ('EA0021762', 'www.museodelprado.es'),
  ('EA0040021', 'www.muface.es'),
  ('E03134002', 'www.mugeju.es'),
  ('EA0038829', 'www.oepm.es'),
  ('EA0044080', 'www.ont.es'),
  ('EA0041513', 'www.sepe.es'),
  ('EA0042298', 'www.seg-social.es')
) as v(dir3_code, web)
where u.dir3_code = v.dir3_code;

-- Imagen oficial directa donde la web no declara un icono usable.
update public.age_units u set logo_fuente = v.f, web = coalesce(u.web, 'www.gob.es')
from (values
  ('EA0022336', 'https://upload.wikimedia.org/wikipedia/commons/d/d5/AICA_logo.png'),
  ('EA0044067', 'https://www.google.com/s2/favicons?domain=www.aemps.gob.es&sz=128'),
  ('EA0043127', 'https://upload.wikimedia.org/wikipedia/commons/6/64/AESAN_logo.png'),
  ('EA0052052', 'https://upload.wikimedia.org/wikipedia/commons/b/b2/Logotipo_Agencia_Espacial_Espa%C3%B1ola.png'),
  ('EA0045628', 'https://upload.wikimedia.org/wikipedia/commons/7/72/Logo_AECID_-_2025.png'),
  ('EA0041268', 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/Logotipo_del_CSIC.svg/500px-Logotipo_del_CSIC.svg.png'),
  ('EA0045288', 'https://upload.wikimedia.org/wikipedia/commons/e/eb/Logo_de_ANECA.jpg'),
  ('GT-BDE', 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Logo_Banco_de_Espa%C3%B1a.svg/500px-Logo_Banco_de_Espa%C3%B1a.svg.png'),
  ('EA0019768', 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/BNE_logo.svg/500px-BNE_logo.svg.png'),
  ('E00131802', 'https://upload.wikimedia.org/wikipedia/commons/b/b1/CEJlogo.png'),
  ('EA0040767', 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/Centro_de_Estudios_Pol%C3%ADticos_y_Constitucionales.svg/500px-Centro_de_Estudios_Pol%C3%ADticos_y_Constitucionales.svg.png'),
  ('EA0040772', 'https://upload.wikimedia.org/wikipedia/commons/9/9d/Logotipo_del_CIS.png'),
  ('EA0042931', 'https://upload.wikimedia.org/wikipedia/commons/b/b8/CNMC_logo.png'),
  ('EA0023053', 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/66/Logo_del_Comisionado_para_el_Mercado_de_Tabacos.svg/500px-Logo_del_Comisionado_para_el_Mercado_de_Tabacos.svg.png'),
  ('EA0043433', 'https://www.chebro.es/documents/20121/58103/logo_confederacion.png/090d43c5-38a7-41a4-f48d-b11da288deaa?t=1618488221045'),
  ('EA0043782', 'https://upload.wikimedia.org/wikipedia/commons/0/03/Confederaci%C3%B3n_Hidrogr%C3%A1fica_do_Mi%C3%B1o-Sil_-_logo.jpg'),
  ('EA0043800', 'https://upload.wikimedia.org/wikipedia/commons/e/e3/Confederaci%C3%B3n_Hidrogr%C3%A1fica_del_Segura_-_logo_simple.jpg'),
  ('EA0043828', 'https://www.google.com/s2/favicons?domain=www.chtajo.es&sz=128'),
  ('EA0023430', 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/57/Logo_RTVE.es.svg/500px-Logo_RTVE.es.svg.png'),
  ('EA0019850', 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/Instituto_de_la_Cinematograf%C3%ADa_y_de_las_Artes_Audiovisuales.svg/500px-Instituto_de_la_Cinematograf%C3%ADa_y_de_las_Artes_Audiovisuales.svg.png'),
  ('EA0043203', 'https://upload.wikimedia.org/wikipedia/commons/9/98/Logo_del_Instituto_de_las_Mujeres_de_Espa%C3%B1a_2026.png'),
  ('EA0042627', 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Logo_ISCIII.svg/500px-Logo_ISCIII.svg.png'),
  ('EA0040116', 'https://upload.wikimedia.org/wikipedia/commons/1/18/Logotipo_del_Instituto_Nacional_de_Administraci%C3%B3n_P%C3%BAblica.png'),
  ('EA0044387', 'https://www.google.com/s2/favicons?domain=www.incibe.es&sz=128'),
  ('EA0044127', 'https://upload.wikimedia.org/wikipedia/commons/3/31/Logo_Instituto_Nacional_de_Gesti%C3%B3n_Sanitaria.png'),
  ('EA0042131', 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/Logo_INSS.svg/500px-Logo_INSS.svg.png'),
  ('EA0019807', 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Instituto_Nacional_de_las_Artes_Esc%C3%A9nicas_y_de_la_M%C3%BAsica.svg/500px-Instituto_Nacional_de_las_Artes_Esc%C3%A9nicas_y_de_la_M%C3%BAsica.svg.png'),
  ('E00116401', 'https://upload.wikimedia.org/wikipedia/commons/5/57/LogoINTA.gif'),
  ('E00116901', 'https://upload.wikimedia.org/wikipedia/commons/2/28/Logo_banda_ISFAS.jpg'),
  ('GT-MAN', 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Museo_Arqueol%C3%B3gico_Nacional_logo.svg/500px-Museo_Arqueol%C3%B3gico_Nacional_logo.svg.png'),
  ('EA0040021', 'https://upload.wikimedia.org/wikipedia/commons/5/56/Logo_MUFACE.png'),
  ('E03134002', 'https://upload.wikimedia.org/wikipedia/commons/0/04/Logo_de_la_Mutualidad_General_Judicial.png'),
  ('EA0041712', 'https://upload.wikimedia.org/wikipedia/commons/e/e3/Logo_ITSS_Inspecci%C3%B3n_de_Trabajo_y_Seguridad_Social.png'),
  ('EA0023061', 'https://upload.wikimedia.org/wikipedia/commons/b/b0/Logo_Parque_M%C3%B3vil_del_Estado_PME.png'),
  ('EA0041513', 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/Logo_SEPE.svg/500px-Logo_SEPE.svg.png'),
  ('EA0042298', 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Logo_TGSS.svg/500px-Logo_TGSS.svg.png')
) as v(dir3_code, f)
where u.dir3_code = v.dir3_code;

-- Después de llamar a la función y revisar a ojo:
-- 1. Descartados (banda genérica del Gobierno, escudo o imagen que no es su
--    logo): logo_url nulo y logo_origen = 'descartado'.
-- 2. Emblema propio recortado de la imagen oficial, en public/organismos.
update public.age_units u set logo_url = v.l, logo_hash = null, logo_origen = 'recorte'
from (values
  ('EA0043127', '/organismos/aesan.png'),
  ('E04865601', '/organismos/aesa.png'),
  ('E00131802', '/organismos/cej.png'),
  ('EA0042931', '/organismos/cnmc.png'),
  ('EA0043433', '/organismos/chebro.png'),
  ('GT-CSN', '/organismos/csn.png'),
  ('EA0043203', '/organismos/mujeres.png'),
  ('EA0038886', '/organismos/turespana.png'),
  ('EA0040116', '/organismos/inap.png'),
  ('EA0042131', '/organismos/inss.png'),
  ('E00116901', '/organismos/isfas.png'),
  ('EA0040021', '/organismos/muface.png'),
  ('E03134002', '/organismos/mugeju.png'),
  ('EA0023061', '/organismos/pme.png'),
  ('EA0042298', '/organismos/tgss.png')
) as v(dir3_code, l)
where u.dir3_code = v.dir3_code;

-- age_units se lee con permiso por columnas: sin esto la página no carga.
grant select (logo_url) on public.age_units to authenticated;
