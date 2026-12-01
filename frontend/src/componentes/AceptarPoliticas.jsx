import { useState } from 'react';
import { autenticacion } from '../api/servicios';
import { useAutenticacion } from '../contexto/AutenticacionContexto';
import { Alerta, Modal } from './Basicos';
import { Casilla } from './Campos';

const enlace = (ruta, texto) => (
  <a href={ruta} target="_blank" rel="noreferrer">
    {texto}
  </a>
);

/**
 * La primera vez que entra (y cada vez que cambian los documentos), el usuario acepta los Términos y condiciones y
 * autoriza el tratamiento de sus datos (Ley 1581 de 2012). Queda la fecha y la versión como prueba.
 */
export default function AceptarPoliticas() {
  const { usuario, recargarPerfil, cerrarSesion } = useAutenticacion();
  const [acepto, setAcepto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  if (!usuario?.politicas_pendientes) return null;

  async function aceptar() {
    setEnviando(true);
    setError('');
    try {
      await autenticacion.aceptarPoliticas();
      await recargarPerfil();
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      abierto
      titulo="Antes de continuar"
      alCerrar={() => {}}
      pie={
        <>
          <button type="button" className="boton boton--secundario" onClick={() => cerrarSesion()}>
            Cerrar sesión
          </button>
          <button type="button" className="boton" onClick={aceptar} disabled={!acepto || enviando}>
            {enviando ? 'Guardando…' : 'Aceptar y continuar'}
          </button>
        </>
      }
    >
      <p style={{ marginTop: 0 }}>
        Para usar SIGMA necesitamos que acepte los {enlace('/legal/terminos', 'Términos y condiciones')} y autorice el tratamiento de sus datos personales según
        la {enlace('/legal/tratamiento-datos', 'Política de tratamiento de datos')}.
      </p>
      <ul style={{ margin: '0 0 12px', paddingLeft: 20 }}>
        <li>Usamos sus datos solo para prestar el servicio: cuentas, mantenimientos, emergencias, notificaciones, facturación y soporte.</li>
        <li>Puede consultarlos, corregirlos, pedir que los eliminemos o revocar esta autorización desde Soporte técnico.</li>
        <li>No vendemos sus datos ni los usamos para publicidad.</li>
      </ul>
      <Alerta>{error}</Alerta>
      <Casilla
        etiqueta={
          <span>
            Acepto los Términos y condiciones y autorizo el tratamiento de mis datos personales ({enlace('/legal/autorizacion-datos', 'ver la autorización')}).
          </span>
        }
        valor={acepto}
        alCambiar={setAcepto}
      />
    </Modal>
  );
}
