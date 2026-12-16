-- =====================================================================
-- Asamblea de Madrid: enlaces guardados, de ctyp a www
-- sql/148-asamblea-madrid-www.sql
--
-- Desde el 15-12-2026 ctyp.asambleamadrid.es solo sirve la web del Consejo
-- de Transparencia: fotos, fichas, logos y PDF del BOAM dan 404 ahí. Los
-- mismos documentos están en www.asambleamadrid.es con las mismas rutas.
-- Solo cambia la dirección: la huella de los trámites no la usa, así que
-- no crea duplicados ni avisos. Se puede ejecutar más de una vez.
-- =====================================================================

update public.ccaa_diputados
set foto_url = replace(foto_url, '//ctyp.asambleamadrid.es/', '//www.asambleamadrid.es/'),
    url_ficha = replace(replace(url_ficha, '//ctyp.asambleamadrid.es/es/web/guest/', '//www.asambleamadrid.es/'), '//ctyp.asambleamadrid.es/', '//www.asambleamadrid.es/')
where foto_url like '%//ctyp.asambleamadrid.es/%' or url_ficha like '%//ctyp.asambleamadrid.es/%';

update public.ccaa_grupos
set logo_url = replace(logo_url, '//ctyp.asambleamadrid.es/', '//www.asambleamadrid.es/'),
    url = replace(url, '//ctyp.asambleamadrid.es/', '//www.asambleamadrid.es/')
where logo_url like '%//ctyp.asambleamadrid.es/%' or url like '%//ctyp.asambleamadrid.es/%';

update public.ccaa_boletines
set url = replace(url, '//ctyp.asambleamadrid.es/', '//www.asambleamadrid.es/'),
    url_pdf = replace(url_pdf, '//ctyp.asambleamadrid.es/', '//www.asambleamadrid.es/')
where url like '%//ctyp.asambleamadrid.es/%' or url_pdf like '%//ctyp.asambleamadrid.es/%';

update public.ccaa_tramites
set url = replace(url, '//ctyp.asambleamadrid.es/', '//www.asambleamadrid.es/')
where url like '%//ctyp.asambleamadrid.es/%';

update public.ccaa_expedientes
set url = replace(url, '//ctyp.asambleamadrid.es/', '//www.asambleamadrid.es/')
where url like '%//ctyp.asambleamadrid.es/%';
