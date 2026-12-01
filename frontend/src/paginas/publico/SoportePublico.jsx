import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Clock, LifeBuoy, Mail, MessageCircle, Siren } from 'lucide-react';
import { useAutenticacion } from '../../contexto/AutenticacionContexto';
import FormularioSoporte from '../../componentes/FormularioSoporte';
import PaginaPublica from './PaginaPublica';
import { CONTACTO } from './contenidoLanding';
import { RESPONSABLE } from './contenidoLegal';

/** Soporte técnico (/soporte): canales de contacto y formulario con número de seguimiento. */
export default function SoportePublico() {
  const { usuario } = useAutenticacion();

  useEffect(() => {
    document.title = 'Soporte técnico · SIGMA';
  }, []);

  const whatsapp = `https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent('Hola, necesito soporte con SIGMA.')}`;

  return (
    <PaginaPublica>
      <div className="soporte-publico">
        <header className="soporte-publico__cabecera">
          <LifeBuoy size={34} aria-hidden="true" />
          <div>
            <h1>Soporte técnico</h1>
            <p>Cuéntenos qué pasa: fallas, dudas de uso, sugerencias, peticiones, quejas o reclamos. Le damos un número de seguimiento.</p>
          </div>
        </header>

        <div className="soporte-publico__canales">
          <a className="soporte-canal" href={whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle size={22} aria-hidden="true" />
            <b>WhatsApp</b>
            <span>{RESPONSABLE.whatsapp}</span>
          </a>
          <a className="soporte-canal" href={`mailto:${CONTACTO.correo}?subject=${encodeURIComponent('Soporte SIGMA')}`}>
            <Mail size={22} aria-hidden="true" />
            <b>Correo</b>
            <span>{CONTACTO.correo}</span>
          </a>
          <div className="soporte-canal">
            <Clock size={22} aria-hidden="true" />
            <b>Tiempos de respuesta</b>
            <span>Fallas: 1 día hábil. Dudas de uso: 2 días hábiles. Peticiones, quejas y reclamos: hasta 15 días hábiles.</span>
          </div>
          <div className="soporte-canal soporte-canal--urgente">
            <Siren size={22} aria-hidden="true" />
            <b>¿Una emergencia en un ascensor?</b>
            <span>Escanee el QR de la cabina para avisar al técnico. Si hay riesgo para la vida, llame al 123.</span>
          </div>
        </div>

        {usuario && (
          <p className="soporte-publico__sesion">
            Tiene la sesión abierta: en el panel puede enviar su solicitud y ver su estado en <Link to="/soporte/solicitudes">Soporte técnico</Link>.
          </p>
        )}

        <section className="soporte-publico__formulario" aria-labelledby="titulo-formulario-soporte">
          <h2 id="titulo-formulario-soporte">Escríbanos</h2>
          <FormularioSoporte publico />
        </section>

        <p className="soporte-publico__legal">
          Para pedir, corregir o eliminar sus datos personales use la <Link to="/legal/eliminacion-datos">Solicitud de eliminación de datos</Link>. Conozca también sus{' '}
          <Link to="/legal/derechos-consumidor">derechos como consumidor</Link>.
        </p>
      </div>
    </PaginaPublica>
  );
}
