import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarClock, FileWarning, LifeBuoy, Siren } from 'lucide-react';
import { notificaciones } from '../api/servicios';
import { escuchar, tiempoRealDisponible } from '../api/tiempoReal';
import { useAutenticacion } from '../contexto/AutenticacionContexto';
import { useNotificar } from '../contexto/NotificacionesContexto';
import { fechaHora } from '../utilidades/formato';

const INTERVALO_MS = 60 * 1000;

const esEmergencia = (notificacion) => Boolean(notificacion?.tipo?.includes('Emergencia'));

function iconoDe(notificacion) {
  if (esEmergencia(notificacion)) return Siren;
  if (notificacion.tipo?.includes('Soporte')) return LifeBuoy;
  return notificacion.tipo?.includes('Contrato') ? FileWarning : CalendarClock;
}

/**
 * Campana del encabezado con los avisos en la aplicación (RF-021): emergencias, mantenimientos
 * próximos o reprogramados y contratos por vencer.
 */
export default function CampanaNotificaciones() {
  const navegar = useNavigate();
  const notificar = useNotificar();
  const { usuario } = useAutenticacion();
  const [abierta, setAbierta] = useState(false);
  const [lista, setLista] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const contenedor = useRef(null);

  const cargar = useCallback(() => {
    notificaciones
      .listar({ por_pagina: 10 })
      .then((r) => {
        if (!Array.isArray(r?.datos)) return;
        setLista(r.datos);
        setNoLeidas(r.no_leidas ?? r.datos.filter((n) => !n.leida).length);
      })
      .catch(() => {});
  }, []);

  // Con WebSocket los avisos llegan al instante y la consulta periódica queda solo de respaldo.
  useEffect(() => {
    cargar();
    const temporizador = setInterval(cargar, tiempoRealDisponible() ? INTERVALO_MS * 5 : INTERVALO_MS);
    return () => clearInterval(temporizador);
  }, [cargar]);

  // Aviso en vivo por WebSocket: recarga la campana y, si es una emergencia, la muestra como alerta con «Ver».
  // Las páginas que lo necesitan (Emergencias) escuchan el evento «sigma:notificacion» de la ventana.
  // El manejador va en una referencia: así la suscripción no se rehace (ni pierde avisos) al cambiar de página.
  const alRecibir = useRef(null);
  alRecibir.current = (datos = {}) => {
    cargar();
    window.dispatchEvent(new CustomEvent('sigma:notificacion', { detail: datos }));
    if (!esEmergencia(datos)) return;
    notificar(`${datos.titulo}. ${datos.mensaje}`, datos.urgente ? 'emergencia' : 'info', {
      duracion: datos.urgente ? 20000 : 8000,
      accion: datos.enlace ? { texto: 'Ver', alHacer: () => navegar(datos.enlace) } : undefined,
    });
  };

  useEffect(() => {
    if (!usuario?.id || !tiempoRealDisponible()) return undefined;
    return escuchar(`usuarios.${usuario.id}`, { 'notificacion.recibida': (datos) => alRecibir.current(datos) });
  }, [usuario?.id]);

  useEffect(() => {
    if (!abierta) return undefined;
    const alClic = (evento) => contenedor.current && !contenedor.current.contains(evento.target) && setAbierta(false);
    const alTecla = (evento) => evento.key === 'Escape' && setAbierta(false);
    document.addEventListener('mousedown', alClic);
    window.addEventListener('keydown', alTecla);
    return () => {
      document.removeEventListener('mousedown', alClic);
      window.removeEventListener('keydown', alTecla);
    };
  }, [abierta]);

  async function abrir(notificacion) {
    setAbierta(false);
    if (!notificacion.leida) {
      await notificaciones.marcarLeida(notificacion.id).catch(() => {});
      cargar();
    }
    if (notificacion.enlace) navegar(notificacion.enlace);
  }

  async function marcarTodas() {
    await notificaciones.marcarTodas().catch(() => {});
    cargar();
  }

  return (
    <div className="campana" ref={contenedor}>
      <button
        type="button"
        className="boton-icono"
        onClick={() => {
          setAbierta((valor) => !valor);
          if (!abierta) cargar();
        }}
        aria-label={noLeidas ? `Notificaciones: ${noLeidas} sin leer` : 'Notificaciones'}
        aria-expanded={abierta}
        title="Notificaciones"
      >
        <Bell size={18} />
        {noLeidas > 0 && <span className="campana__contador tabular">{noLeidas > 9 ? '9+' : noLeidas}</span>}
      </button>

      {abierta && (
        <div className="campana__panel" role="dialog" aria-label="Notificaciones">
          <div className="campana__cabecera">
            <b>Notificaciones</b>
            {noLeidas > 0 && (
              <button type="button" className="boton boton--fantasma boton--pequeno" onClick={marcarTodas}>
                Marcar todas como leídas
              </button>
            )}
          </div>
          {lista.length ? (
            <ul className="campana__lista">
              {lista.map((notificacion) => {
                const Icono = iconoDe(notificacion);
                return (
                  <li key={notificacion.id}>
                    <button type="button" className={`campana__item${notificacion.leida ? '' : ' campana__item--nueva'}`} onClick={() => abrir(notificacion)}>
                      <Icono size={16} aria-hidden="true" />
                      <span>
                        <b>{notificacion.titulo}</b>
                        <span className="campana__mensaje">{notificacion.mensaje}</span>
                        <span className="campana__fecha">{fechaHora(notificacion.created_at)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="campana__vacio">No tiene notificaciones.</p>
          )}
        </div>
      )}
    </div>
  );
}
