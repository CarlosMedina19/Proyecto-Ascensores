import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { soporte } from '../api/servicios';
import { useFormulario } from '../hooks/useFormulario';
import { Alerta } from './Basicos';
import { CampoArea, CampoSelector, CampoTexto, Casilla } from './Campos';

export const CATEGORIAS_SOPORTE = {
  falla: 'Falla del sistema',
  uso: 'Duda de uso',
  sugerencia: 'Sugerencia',
  peticion: 'Petición',
  queja: 'Queja',
  reclamo: 'Reclamo',
  datos_personales: 'Datos personales',
};

/** Derechos del titular (Ley 1581 de 2012, art. 8). */
export const TIPOS_DATOS = {
  consulta: 'Conocer qué datos míos tienen',
  actualizacion: 'Actualizar o corregir mis datos',
  supresion: 'Eliminar mis datos',
  revocatoria: 'Revocar la autorización',
};

/**
 * Formulario de soporte técnico, PQR y datos personales.
 * - publico: sin sesión pide nombre, correo y la autorización de tratamiento de datos.
 * - soloDatos: formulario de «Solicitud de eliminación de datos» (la categoría queda fija).
 */
export default function FormularioSoporte({ publico = false, soloDatos = false, categoriaInicial = '', tipoDatosInicial = '', alEnviar }) {
  const [recibido, setRecibido] = useState(null);
  const iniciales = {
    nombre: '',
    correo: '',
    telefono: '',
    documento: '',
    categoria: soloDatos ? 'datos_personales' : categoriaInicial,
    tipo_datos: tipoDatosInicial || (soloDatos ? 'supresion' : ''),
    asunto: '',
    mensaje: '',
    autorizacion_datos: false,
  };
  const { datos, setDatos, cambiar, error, mensajeError, enviando, enviar } = useFormulario(iniciales);
  const esDatos = datos.categoria === 'datos_personales';

  async function alEnviarFormulario(evento) {
    evento.preventDefault();
    const cuerpo = {
      categoria: datos.categoria,
      asunto: datos.asunto || (esDatos ? TIPOS_DATOS[datos.tipo_datos] : ''),
      mensaje: datos.mensaje,
      ...(esDatos ? { tipo_datos: datos.tipo_datos, documento: datos.documento } : {}),
      ...(publico ? { nombre: datos.nombre, correo: datos.correo, telefono: datos.telefono || null, autorizacion_datos: datos.autorizacion_datos } : {}),
    };
    const r = await enviar(() => (publico ? soporte.enviarPublico(cuerpo) : soporte.enviar(cuerpo)));
    if (r) {
      setRecibido(r);
      alEnviar?.(r);
    }
  }

  if (recibido) {
    return (
      <div className="soporte-recibido" role="status">
        <CircleCheck size={36} aria-hidden="true" />
        <h3>Recibimos su solicitud</h3>
        <p>{recibido.mensaje}</p>
        <p className="texto-suave">
          Número de seguimiento: <b>{recibido.datos.numero}</b>
        </p>
        <button
          type="button"
          className="boton boton--secundario"
          onClick={() => {
            setRecibido(null);
            setDatos(iniciales);
          }}
        >
          Enviar otra solicitud
        </button>
      </div>
    );
  }

  return (
    <form className="formulario formulario-soporte" onSubmit={alEnviarFormulario} noValidate>
      <Alerta>{mensajeError}</Alerta>
      {publico && (
        <div className="formulario__fila">
          <CampoTexto etiqueta="Nombre completo" obligatorio autoComplete="name" valor={datos.nombre} alCambiar={cambiar('nombre')} error={error('nombre')} />
          <CampoTexto etiqueta="Correo electrónico" obligatorio tipo="email" autoComplete="email" valor={datos.correo} alCambiar={cambiar('correo')} error={error('correo')} />
        </div>
      )}
      <div className="formulario__fila">
        {!soloDatos && (
          <CampoSelector
            etiqueta="Tipo de solicitud"
            obligatorio
            valor={datos.categoria}
            alCambiar={cambiar('categoria')}
            error={error('categoria')}
            opciones={Object.entries(CATEGORIAS_SOPORTE).map(([valor, texto]) => ({ valor, texto }))}
          />
        )}
        {publico && <CampoTexto etiqueta="Teléfono (opcional)" tipo="tel" autoComplete="tel" valor={datos.telefono} alCambiar={cambiar('telefono')} error={error('telefono')} />}
      </div>
      {esDatos && (
        <div className="formulario__fila">
          <CampoSelector
            etiqueta="¿Qué quiere hacer con sus datos?"
            obligatorio
            valor={datos.tipo_datos}
            alCambiar={cambiar('tipo_datos')}
            error={error('tipo_datos')}
            opciones={Object.entries(TIPOS_DATOS).map(([valor, texto]) => ({ valor, texto }))}
          />
          <CampoTexto
            etiqueta="Número de documento"
            obligatorio
            valor={datos.documento}
            alCambiar={cambiar('documento')}
            error={error('documento')}
            ayuda="Lo usamos para verificar que los datos son suyos."
          />
        </div>
      )}
      <CampoTexto
        etiqueta="Asunto"
        obligatorio={!esDatos}
        valor={datos.asunto}
        alCambiar={cambiar('asunto')}
        error={error('asunto')}
        maxLength={150}
        placeholder={esDatos ? TIPOS_DATOS[datos.tipo_datos] || '' : 'Ej.: No puedo descargar el informe de la orden'}
      />
      <CampoArea
        etiqueta={esDatos ? 'Detalle de su solicitud' : 'Cuéntenos qué pasa'}
        obligatorio
        rows={4}
        maxLength={3000}
        valor={datos.mensaje}
        alCambiar={cambiar('mensaje')}
        error={error('mensaje')}
        placeholder={esDatos ? 'Ej.: Reporté una emergencia por el QR y quiero que eliminen mi teléfono.' : 'Qué estaba haciendo, qué esperaba que pasara y qué pasó.'}
      />
      {publico && (
        <div>
          <Casilla
            etiqueta={
              <span>
                Autorizo el tratamiento de mis datos para atender esta solicitud, según la{' '}
                <Link to="/legal/tratamiento-datos" target="_blank">
                  Política de tratamiento de datos
                </Link>
                .
              </span>
            }
            valor={datos.autorizacion_datos}
            alCambiar={cambiar('autorizacion_datos')}
          />
          {error('autorizacion_datos') && <span className="campo__error">{error('autorizacion_datos')}</span>}
        </div>
      )}
      <button type="submit" className="boton" disabled={enviando || !datos.categoria || (publico && !datos.autorizacion_datos)}>
        {enviando ? 'Enviando…' : 'Enviar solicitud'}
      </button>
    </form>
  );
}
