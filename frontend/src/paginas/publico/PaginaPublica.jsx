import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useAutenticacion } from '../../contexto/AutenticacionContexto';
import { useTema } from '../../hooks/useTema';
import { Logo } from '../../componentes/Marca';
import { DOCUMENTOS } from './contenidoLegal';
import './landing.css';
import './legal.css';

const CLAVE_COOKIES = 'sigma.aviso-cookies';

/** Enlaces del pie: soporte y documentos legales. */
export function EnlacesLegales() {
  return (
    <>
      <Link to="/soporte">Soporte técnico</Link>
      {DOCUMENTOS.map((d) => (
        <Link key={d.slug} to={`/legal/${d.slug}`}>
          {d.titulo}
        </Link>
      ))}
    </>
  );
}

/**
 * Aviso informativo: SIGMA solo usa almacenamiento local necesario (sesión y preferencias), sin cookies de
 * publicidad ni analítica; por eso no pide consentimiento, solo informa. Se recuerda al tocar «Entendido».
 */
export function AvisoCookies() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(CLAVE_COOKIES) !== '1');
    } catch {
      setVisible(false);
    }
  }, []);

  if (!visible) return null;
  return (
    <div className="aviso-cookies" role="region" aria-label="Aviso de cookies">
      <p>
        SIGMA solo guarda en su navegador lo necesario para funcionar (sesión y preferencias). No usamos cookies de publicidad ni de rastreo.{' '}
        <Link to="/legal/cookies">Política de cookies</Link>
      </p>
      <button
        type="button"
        className="landing-boton landing-boton--primario landing-boton--pequeno"
        onClick={() => {
          try {
            localStorage.setItem(CLAVE_COOKIES, '1');
          } catch {
            // Sin almacenamiento el aviso volverá a salir; no pasa nada más.
          }
          setVisible(false);
        }}
      >
        Entendido
      </button>
    </div>
  );
}

/** Estructura de las páginas públicas de soporte y legales: encabezado, contenido, pie y aviso de cookies. */
export default function PaginaPublica({ children }) {
  const { usuario } = useAutenticacion();
  const { tema, alternar } = useTema();

  return (
    <div className="landing pagina-publica">
      <header className="landing-nav landing-nav--fija">
        <div className="landing-contenedor landing-nav__fila">
          <Link to="/" className="landing-marca" aria-label="SIGMA, ir a la página de inicio">
            <Logo tamano={34} />
            <span>SIGMA</span>
          </Link>
          <div className="landing-nav__acciones">
            <Link to="/soporte" className="pagina-publica__enlace">
              Soporte
            </Link>
            <button type="button" className="landing-icono" onClick={alternar} aria-label={tema === 'oscuro' ? 'Usar tema claro' : 'Usar tema oscuro'}>
              {tema === 'oscuro' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link to={usuario ? '/inicio' : '/iniciar-sesion'} className="landing-boton landing-boton--primario landing-boton--pequeno">
              {usuario ? 'Ir al panel' : 'Iniciar sesión'}
            </Link>
          </div>
        </div>
      </header>
      <main className="landing-contenedor pagina-publica__contenido">{children}</main>
      <footer className="landing-pie">
        <div className="landing-contenedor">
          <nav aria-label="Soporte y documentos legales" className="pagina-publica__pie-enlaces">
            <EnlacesLegales />
          </nav>
        </div>
        <p className="landing-contenedor landing-pie__derechos">© {new Date().getFullYear()} SIGMA. Todos los derechos reservados.</p>
      </footer>
      <AvisoCookies />
    </div>
  );
}
