'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { toast } from '@/lib/toast';

/**
 * El cliente de un proyecto, con alta al momento (21-12-2026, maqueta
 * «Nuevo proyecto y cliente»). Escribes el nombre: si ya existe lo
 * eliges; si no, la primera opción es «Crear cliente «…»» y basta con
 * pulsar Intro. Los datos del cliente se completan después.
 *
 * El cliente es de la organización de quien lo crea; sin organización,
 * de esa persona (sql/157).
 *
 * variante 'campo': un campo de formulario (nuevo proyecto).
 * variante 'chip': la pastilla de la cabecera del proyecto.
 */

function normal(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function ClienteSelector({
  clientes,
  valor,
  onCambiar,
  onCreado,
  userId,
  organizationId,
  variante = 'campo',
  id,
}) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const [activo, setActivo] = useState(0);
  const [creando, setCreando] = useState(false);
  const caja = useRef(null);
  const entrada = useRef(null);
  const actual = clientes.find((c) => c.id === valor) || null;

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => {
      if (caja.current && !caja.current.contains(e.target)) setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, [abierto]);

  const q = normal(texto);
  const exacto = q ? clientes.find((c) => normal(c.nombre) === q) : null;
  const opciones = useMemo(() => {
    const lista = q ? clientes.filter((c) => normal(c.nombre).includes(q)) : clientes;
    const items = lista.slice(0, 8).map((c) => ({ tipo: 'cliente', c }));
    if (q && !exacto) items.unshift({ tipo: 'crear' });
    if (!q && valor) items.push({ tipo: 'ninguno' });
    return items;
  }, [clientes, q, exacto, valor]);

  async function crear() {
    const nombre = texto.trim().replace(/\s+/g, ' ');
    if (!nombre || creando) return;
    setCreando(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('clients')
      .insert({ nombre, organization_id: organizationId || null, created_by: userId, activo: true })
      .select('id, nombre')
      .single();
    setCreando(false);
    if (error) {
      toast('No se ha podido crear el cliente');
      return;
    }
    onCreado?.(data);
    onCambiar(data.id);
    setTexto('');
    setAbierto(false);
  }

  function elegir(op) {
    if (op.tipo === 'crear') return crear();
    onCambiar(op.tipo === 'ninguno' ? null : op.c.id);
    setTexto('');
    setAbierto(false);
  }

  function tecla(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActivo((i) => Math.min(opciones.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActivo((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (opciones[activo]) elegir(opciones[activo]);
      else if (q && !exacto) crear();
    } else if (e.key === 'Escape') {
      setAbierto(false);
    }
  }

  const lista = abierto && (
    <div className="pj-combo-lista" role="listbox">
      {opciones.map((op, i) => {
        if (op.tipo === 'crear') {
          return (
            <button
              key="crear"
              type="button"
              role="option"
              aria-selected={i === activo}
              className={`pj-combo-op crear${i === activo ? ' on' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={crear}
              disabled={creando}
            >
              <i className="ti ti-plus" aria-hidden="true"></i>
              {creando ? 'Creando…' : `Crear cliente «${texto.trim()}»`}
            </button>
          );
        }
        if (op.tipo === 'ninguno') {
          return (
            <button
              key="ninguno"
              type="button"
              role="option"
              aria-selected={i === activo}
              className={`pj-combo-op${i === activo ? ' on' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => elegir(op)}
            >
              <span style={{ color: '#6e6a63' }}>Sin cliente (por cuenta propia)</span>
            </button>
          );
        }
        return (
          <button
            key={op.c.id}
            type="button"
            role="option"
            aria-selected={i === activo}
            className={`pj-combo-op${i === activo ? ' on' : ''}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => elegir(op)}
          >
            <span>{op.c.nombre}</span>
            {op.c.id === valor && <i className="ti ti-check" aria-hidden="true" style={{ color: '#6d5aef' }}></i>}
          </button>
        );
      })}
      {opciones.length === 0 && <div className="pj-combo-vacio">Escribe el nombre del cliente</div>}
    </div>
  );

  if (variante === 'chip') {
    return (
      <div className="pj-combo" ref={caja}>
        {abierto ? (
          <input
            ref={entrada}
            autoFocus
            className="pj-chip-input"
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setActivo(0);
            }}
            onKeyDown={tecla}
            placeholder="Buscar o crear cliente"
            aria-label="Cliente"
          />
        ) : (
          <button type="button" className="pj-chip" onClick={() => setAbierto(true)} aria-haspopup="listbox">
            {actual ? `Cliente: ${actual.nombre}` : 'Añadir cliente'}
            <i className="ti ti-chevron-down" aria-hidden="true"></i>
          </button>
        )}
        {lista}
      </div>
    );
  }

  return (
    <div className="pj-combo" ref={caja}>
      <input
        id={id}
        className="pj-input"
        value={abierto ? texto : actual?.nombre || texto}
        onFocus={() => {
          setAbierto(true);
          setTexto('');
          setActivo(0);
        }}
        onChange={(e) => {
          setTexto(e.target.value);
          setAbierto(true);
          setActivo(0);
        }}
        onKeyDown={tecla}
        placeholder="Escribe el nombre del cliente"
        autoComplete="off"
      />
      {lista}
      <span className="pj-ayuda">Escribe el nombre y pulsa Intro para crearlo. Lo puedes completar después.</span>
    </div>
  );
}
