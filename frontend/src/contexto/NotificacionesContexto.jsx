import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2, CircleAlert, Info, LoaderCircle, Siren, TriangleAlert } from 'lucide-react';

const NotificacionesContexto = createContext(() => {});

const ICONOS = { exito: CheckCircle2, error: CircleAlert, info: Info, alerta: TriangleAlert, cargando: LoaderCircle, emergencia: Siren };

/**
 * notificar(mensaje, tipo, { id, duracion, accion }):
 * - tipo: 'exito' (por defecto), 'error', 'info', 'alerta', 'cargando' o 'emergencia'.
 * - id: con el mismo id la notificación se reemplaza (por ejemplo, de «Revisando…» al resultado).
 * - duracion: milisegundos en pantalla; las de tipo 'cargando' se quedan hasta que se reemplacen.
 * - accion: { texto, alHacer } muestra un botón (por ejemplo «Ver» en una emergencia); al tocarlo se cierra.
 */
export function ProveedorNotificaciones({ children }) {
  const [lista, setLista] = useState([]);
  const relojes = useRef({});

  const quitar = useCallback((id) => {
    clearTimeout(relojes.current[id]);
    delete relojes.current[id];
    setLista((actual) => actual.filter((n) => n.id !== id));
  }, []);

  const notificar = useCallback(
    (mensaje, tipo = 'exito', opciones = {}) => {
      const id = opciones.id ?? Date.now() + Math.random();
      const duracion = opciones.duracion ?? (tipo === 'cargando' ? null : 4500);
      clearTimeout(relojes.current[id]);
      setLista((actual) => [...actual.filter((n) => n.id !== id), { id, mensaje, tipo, accion: opciones.accion ?? null }]);
      if (duracion) relojes.current[id] = setTimeout(() => quitar(id), duracion);
      return id;
    },
    [quitar],
  );

  return (
    <NotificacionesContexto.Provider value={notificar}>
      {children}
      <div className="notificaciones" role="status" aria-live="polite">
        {lista.map(({ id, mensaje, tipo, accion }) => {
          const Icono = ICONOS[tipo] || Info;
          return (
            <div key={id} className={`notificacion notificacion--${tipo}`}>
              <Icono size={18} aria-hidden="true" />
              <span>{mensaje}</span>
              {accion && (
                <button
                  type="button"
                  className="notificacion__accion"
                  onClick={() => {
                    quitar(id);
                    accion.alHacer();
                  }}
                >
                  {accion.texto}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </NotificacionesContexto.Provider>
  );
}

export function useNotificar() {
  return useContext(NotificacionesContexto);
}
