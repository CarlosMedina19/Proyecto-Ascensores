import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { soporte } from '../../api/servicios';
import { useAutenticacion } from '../../contexto/AutenticacionContexto';
import { useNotificar } from '../../contexto/NotificacionesContexto';
import { useFormulario } from '../../hooks/useFormulario';
import { useListado } from '../../hooks/useListado';
import { Alerta, Cargando, Datos, EncabezadoPagina, EstadoVacio, Insignia, Modal, Paginacion, Tabla, Tarjeta } from '../../componentes/Basicos';
import { CampoArea, CampoSelector } from '../../componentes/Campos';
import FormularioSoporte, { CATEGORIAS_SOPORTE } from '../../componentes/FormularioSoporte';
import { fecha, fechaHora } from '../../utilidades/formato';

const ESTADOS = {
  abierta: { texto: 'Abierta', tipo: 'alerta' },
  en_proceso: { texto: 'En proceso', tipo: 'info' },
  resuelta: { texto: 'Resuelta', tipo: 'exito' },
  cerrada: { texto: 'Cerrada', tipo: 'neutro' },
};

function EstadoSolicitud({ solicitud }) {
  const estado = ESTADOS[solicitud.estado] || ESTADOS.abierta;
  return (
    <>
      <Insignia tipo={estado.tipo}>{estado.texto}</Insignia>
      {solicitud.vencida && (
        <div className="tabla__secundario" style={{ color: 'var(--color-peligro)' }}>
          Vencida
        </div>
      )}
    </>
  );
}

const tipoDe = (s) => `${s.categoria_nombre}${s.tipo_datos_nombre ? ` · ${s.tipo_datos_nombre}` : ''}`;

/** Modal del administrador: datos de quien escribe, el mensaje y la respuesta. */
function ModalResponder({ solicitud, alCerrar }) {
  const notificar = useNotificar();
  const { datos, cambiar, error, mensajeError, enviando, enviar } = useFormulario({
    estado: solicitud.estado === 'abierta' ? 'en_proceso' : solicitud.estado,
    respuesta: solicitud.respuesta || '',
  });

  async function guardar() {
    const r = await enviar(() => soporte.responder(solicitud.id, { estado: datos.estado, respuesta: datos.respuesta || null }));
    if (r) {
      notificar(r.mensaje);
      alCerrar(true);
    }
  }

  return (
    <Modal
      abierto
      ancho
      titulo={`${solicitud.numero} · ${solicitud.asunto}`}
      alCerrar={() => alCerrar(false)}
      pie={
        <>
          <button type="button" className="boton boton--secundario" onClick={() => alCerrar(false)}>
            Cancelar
          </button>
          <button type="button" className="boton" onClick={guardar} disabled={enviando}>
            {enviando ? 'Guardando…' : 'Guardar y avisar'}
          </button>
        </>
      }
    >
      <Datos
        elementos={[
          ['Tipo', tipoDe(solicitud)],
          ['Recibida', fechaHora(solicitud.created_at)],
          ['Responder antes del', solicitud.vence_en ? fecha(solicitud.vence_en) : 'Sin plazo'],
          ['Desde', { web: 'Página pública', panel: 'Panel', app: 'App móvil' }[solicitud.origen] || solicitud.origen],
          ['Nombre', solicitud.nombre],
          ['Documento', solicitud.documento],
          ['Correo', solicitud.correo],
          ['Teléfono', solicitud.telefono],
          ['Autorizó sus datos', solicitud.autorizacion_datos_en ? fechaHora(solicitud.autorizacion_datos_en) : null],
        ]}
      />
      <p style={{ whiteSpace: 'pre-wrap', margin: '16px 0' }}>{solicitud.mensaje}</p>
      {solicitud.categoria === 'datos_personales' && (
        <Alerta tipo="info">
          Verifique que quien escribe es el titular antes de entregar o eliminar datos. No elimine lo que la ley obliga a conservar (facturas, registros contables, trazabilidad de mantenimientos); explíquelo en la respuesta.
        </Alerta>
      )}
      <Alerta>{mensajeError}</Alerta>
      <div className="formulario">
        <CampoSelector
          etiqueta="Estado"
          vacio={null}
          valor={datos.estado}
          alCambiar={cambiar('estado')}
          error={error('estado')}
          opciones={Object.entries(ESTADOS).map(([valor, e]) => ({ valor, texto: e.texto }))}
        />
        <CampoArea
          etiqueta="Respuesta para quien escribió"
          rows={4}
          valor={datos.respuesta}
          alCambiar={cambiar('respuesta')}
          error={error('respuesta')}
          ayuda="Le llega como notificación (y por correo si escribió sin cuenta)."
        />
      </div>
    </Modal>
  );
}

/** Bandeja del administrador: pendientes primero, con su plazo. */
function BandejaSoporte() {
  const [resumen, setResumen] = useState(null);
  const [abierta, setAbierta] = useState(null);
  // Función estable: si cambiara en cada render, el listado se recargaría sin parar.
  const consultar = useCallback(async (f) => {
    const r = await soporte.listar(f);
    setResumen(r.resumen);
    return r;
  }, []);
  const { filas, metadatos, cargando, error, filtros, cambiarFiltro, setPagina, recargar } = useListado(consultar, { estado: 'pendientes', categoria: '' });

  return (
    <>
      <EncabezadoPagina titulo="Soporte y PQR" descripcion={['Fallas, dudas, peticiones, quejas y reclamos', 'Solicitudes de datos personales (Ley 1581)', 'Plazos en días hábiles']} />
      {resumen && (
        <div className="tarjetas-resumen" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <Insignia tipo="alerta">{resumen.pendientes} pendientes</Insignia>
          <Insignia tipo={resumen.vencidas ? 'peligro' : 'neutro'}>{resumen.vencidas} vencidas</Insignia>
          <Insignia tipo="info">{resumen.datos_personales} de datos personales</Insignia>
        </div>
      )}
      <Tarjeta sinRelleno>
        <div className="filtros">
          <div className="filtros__busqueda">
            <Search size={16} aria-hidden="true" />
            <input
              className="campo__control"
              placeholder="Buscar por número, nombre, correo o asunto"
              value={filtros.busqueda}
              onChange={(e) => cambiarFiltro('busqueda', e.target.value)}
              aria-label="Buscar solicitudes"
            />
          </div>
          <select className="campo__control" value={filtros.estado} onChange={(e) => cambiarFiltro('estado', e.target.value)} aria-label="Estado">
            <option value="pendientes">Pendientes</option>
            <option value="">Todas</option>
            {Object.entries(ESTADOS).map(([valor, e]) => (
              <option key={valor} value={valor}>
                {e.texto}
              </option>
            ))}
          </select>
          <select className="campo__control" value={filtros.categoria} onChange={(e) => cambiarFiltro('categoria', e.target.value)} aria-label="Tipo">
            <option value="">Todos los tipos</option>
            {Object.entries(CATEGORIAS_SOPORTE).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </div>
        {error && (
          <div style={{ padding: 16 }}>
            <Alerta>{error}</Alerta>
          </div>
        )}
        {cargando && !filas.length ? (
          <Cargando />
        ) : (
          <Tabla
            filas={filas}
            alSeleccionar={setAbierta}
            vacio={<EstadoVacio titulo="No hay solicitudes" descripcion="Las solicitudes de la página pública, el panel y la app aparecen aquí." />}
            columnas={[
              {
                clave: 'numero',
                titulo: 'Solicitud',
                render: (s) => (
                  <>
                    <strong>{s.numero}</strong>
                    <div className="tabla__secundario">{tipoDe(s)}</div>
                  </>
                ),
              },
              {
                clave: 'asunto',
                titulo: 'Asunto',
                render: (s) => (
                  <>
                    {s.asunto}
                    <div className="tabla__secundario">{s.nombre}</div>
                  </>
                ),
              },
              { clave: 'recibida', titulo: 'Recibida', render: (s) => fechaHora(s.created_at) },
              { clave: 'vence', titulo: 'Plazo', render: (s) => (s.vence_en ? fecha(s.vence_en) : <span className="texto-suave">Sin plazo</span>) },
              { clave: 'estado', titulo: 'Estado', render: (s) => <EstadoSolicitud solicitud={s} /> },
            ]}
          />
        )}
        <Paginacion metadatos={metadatos} alCambiar={setPagina} />
      </Tarjeta>
      {abierta && (
        <ModalResponder
          solicitud={abierta}
          alCerrar={(cambio) => {
            setAbierta(null);
            if (cambio) recargar();
          }}
        />
      )}
    </>
  );
}

/** Cliente, técnico y demás roles: nueva solicitud y sus solicitudes con la respuesta. */
function MisSolicitudes() {
  const [parametros] = useSearchParams();
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');

  const cargar = useCallback(
    () =>
      soporte
        .mias({ por_pagina: 20 })
        .then((r) => setLista(r.datos))
        .catch((e) => setError(e.message)),
    [],
  );

  useEffect(() => {
    cargar();
  }, [cargar]);

  const categoria = parametros.get('categoria') || '';
  const tipo = parametros.get('tipo') || '';

  return (
    <>
      <EncabezadoPagina titulo="Soporte técnico" descripcion={['Fallas, dudas y sugerencias', 'Peticiones, quejas y reclamos', 'Solicitudes sobre sus datos personales']} />
      <div className="rejilla-dos" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        <Tarjeta titulo="Nueva solicitud">
          <FormularioSoporte categoriaInicial={categoria} tipoDatosInicial={tipo} alEnviar={cargar} />
        </Tarjeta>
        <Tarjeta titulo="Mis solicitudes">
          <Alerta>{error}</Alerta>
          {lista === null ? (
            <Cargando />
          ) : lista.length === 0 ? (
            <EstadoVacio titulo="Aún no tiene solicitudes" descripcion="Cuando envíe una, verá aquí su estado y nuestra respuesta." />
          ) : (
            <ul className="lista-solicitudes" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
              {lista.map((s) => (
                <li key={s.id} style={{ borderBottom: '1px solid var(--color-borde)', paddingBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                    <strong>{s.numero}</strong>
                    <EstadoSolicitud solicitud={s} />
                  </div>
                  <div>{s.asunto}</div>
                  <div className="tabla__secundario">
                    {tipoDe(s)} · {fechaHora(s.created_at)}
                    {s.vence_en && s.estado !== 'resuelta' && s.estado !== 'cerrada' ? ` · respuesta antes del ${fecha(s.vence_en)}` : ''}
                  </div>
                  {s.respuesta && (
                    <p style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>
                      <b>Respuesta:</b> {s.respuesta}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </>
  );
}

/** Soporte técnico en el panel: el administrador atiende la bandeja; los demás envían y siguen sus solicitudes. */
export default function SolicitudesSoporte() {
  const { tienePermiso } = useAutenticacion();
  return tienePermiso('soporte.gestionar') ? <BandejaSoporte /> : <MisSolicitudes />;
}
