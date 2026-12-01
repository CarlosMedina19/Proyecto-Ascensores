import { useEffect } from 'react';
import { Link, Navigate, NavLink, useParams } from 'react-router-dom';
import FormularioSoporte from '../../componentes/FormularioSoporte';
import PaginaPublica from './PaginaPublica';
import { ACTUALIZADO, DOCUMENTOS, documentoLegal } from './contenidoLegal';

/** Documentos legales (/legal/:documento): índice a la izquierda y el documento elegido. */
export default function Legal() {
  const { documento: slug } = useParams();
  const documento = documentoLegal(slug);

  useEffect(() => {
    if (!documento) return;
    document.title = `${documento.titulo} · SIGMA`;
    window.scrollTo(0, 0);
  }, [documento]);

  if (!documento) return <Navigate to="/legal/terminos" replace />;

  return (
    <PaginaPublica>
      <div className="legal">
        <nav className="legal__indice" aria-label="Documentos legales">
          <p className="legal__indice-titulo">Legal</p>
          {DOCUMENTOS.map((d) => (
            <NavLink key={d.slug} to={`/legal/${d.slug}`} className={({ isActive }) => `legal__indice-enlace${isActive ? ' activo' : ''}`}>
              {d.titulo}
            </NavLink>
          ))}
          <NavLink to="/soporte" className="legal__indice-enlace">
            Soporte técnico
          </NavLink>
        </nav>
        <article className="legal__documento">
          <h1>{documento.titulo}</h1>
          <p className="legal__resumen">{documento.resumen}</p>
          <p className="legal__fecha">Última actualización: {ACTUALIZADO}</p>
          {documento.secciones.map((seccion) => (
            <section key={seccion.titulo} className="legal__seccion">
              <h2>{seccion.titulo}</h2>
              {(seccion.texto || []).map((parrafo) => (
                <p key={parrafo}>{parrafo}</p>
              ))}
              {seccion.lista && (
                <ul>
                  {seccion.lista.map((punto) => (
                    <li key={punto}>{punto}</li>
                  ))}
                </ul>
              )}
              {seccion.enlaces && (
                <p className="legal__enlaces">
                  {seccion.enlaces.map((e) => (
                    <Link key={e.ruta} to={e.ruta}>
                      {e.texto}
                    </Link>
                  ))}
                </p>
              )}
            </section>
          ))}
          {documento.formulario && (
            <section className="legal__seccion legal__formulario" aria-labelledby="formulario-datos">
              <h2 id="formulario-datos">Envíe su solicitud</h2>
              <FormularioSoporte publico soloDatos />
            </section>
          )}
        </article>
      </div>
    </PaginaPublica>
  );
}
