import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProveedorAutenticacion, useAutenticacion } from '../contexto/AutenticacionContexto';
import { ProveedorNotificaciones } from '../contexto/NotificacionesContexto';
import { guardarToken } from '../api/cliente';
import Legal from '../paginas/publico/Legal';
import SoportePublico from '../paginas/publico/SoportePublico';
import SolicitudesSoporte from '../paginas/soporte/SolicitudesSoporte';
import AceptarPoliticas from '../componentes/AceptarPoliticas';
import Perfil from '../paginas/Perfil';
import { DOCUMENTOS } from '../paginas/publico/contenidoLegal';

function respuestaJson(cuerpo, estado = 200) {
  return Promise.resolve({ ok: estado < 400, status: estado, json: () => Promise.resolve(cuerpo) });
}

/** Simula la API: cada ruta "MÉTODO /ruta" responde lo indicado; el resto, lista vacía. */
function simularApi(respuestas) {
  const llamadas = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url, opciones = {}) => {
      const ruta = new URL(url).pathname.replace('/api/v1', '');
      const clave = `${opciones.method || 'GET'} ${ruta}`;
      llamadas.push({ clave, cuerpo: opciones.body ? JSON.parse(opciones.body) : null });
      const respuesta = typeof respuestas[clave] === 'function' ? respuestas[clave]() : respuestas[clave];
      if (respuesta) return respuestaJson(...(Array.isArray(respuesta) ? respuesta : [respuesta]));
      return respuestaJson({ datos: [] });
    }),
  );
  return llamadas;
}

function montar(elemento, ruta, patron) {
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <ProveedorNotificaciones>
        <ProveedorAutenticacion>
          <Routes>
            <Route path={patron} element={elemento} />
            <Route path="*" element={<p>Otra página</p>} />
          </Routes>
        </ProveedorAutenticacion>
      </ProveedorNotificaciones>
    </MemoryRouter>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  guardarToken(null);
});

describe('documentos legales', () => {
  it('estan los ocho documentos pedidos', () => {
    expect(DOCUMENTOS.map((d) => d.titulo)).toEqual([
      'Términos y condiciones',
      'Política de privacidad',
      'Política de tratamiento de datos personales',
      'Política de cookies',
      'Aviso de privacidad',
      'Autorización de tratamiento de datos',
      'Derechos del consumidor',
      'Solicitud de eliminación de datos',
    ]);
  });

  it('muestra el documento, el índice y el aviso de cookies, que se recuerda al cerrarlo', async () => {
    simularApi({});
    montar(<Legal />, '/legal/tratamiento-datos', '/legal/:documento');

    expect(await screen.findByRole('heading', { level: 1, name: 'Política de tratamiento de datos personales' })).toBeInTheDocument();
    expect(screen.getByText(/Ley 1581, art\. 8/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Derechos del consumidor' })[0]).toHaveAttribute('href', '/legal/derechos-consumidor');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByRole('region', { name: 'Aviso de cookies' })).not.toBeInTheDocument();
    expect(localStorage.getItem('sigma.aviso-cookies')).toBe('1');
  });

  it('la solicitud de eliminación de datos pide documento y autorización y da un número de seguimiento', async () => {
    const llamadas = simularApi({
      'POST /publico/soporte': [{ datos: { id: 1, numero: 'SOP-2026-00001' }, mensaje: 'Recibimos su solicitud SOP-2026-00001. Le responderemos a más tardar el 22/12/2026.' }, 201],
    });
    montar(<Legal />, '/legal/eliminacion-datos', '/legal/:documento');
    const usuario = userEvent.setup();

    await usuario.type(await screen.findByLabelText(/Nombre completo/), 'Laura Gómez');
    await usuario.type(screen.getByLabelText(/Correo electrónico/), 'laura@ejemplo.co');
    await usuario.type(screen.getByLabelText(/Número de documento/), '1012345678');
    await usuario.type(screen.getByLabelText(/Detalle de su solicitud/), 'Quiero que borren mi teléfono.');
    expect(screen.getByRole('button', { name: 'Enviar solicitud' })).toBeDisabled();
    await usuario.click(screen.getByLabelText(/Autorizo el tratamiento de mis datos/));
    await usuario.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    expect(await screen.findByText('SOP-2026-00001')).toBeInTheDocument();
    const envio = llamadas.find((l) => l.clave === 'POST /publico/soporte');
    expect(envio.cuerpo).toMatchObject({
      categoria: 'datos_personales',
      tipo_datos: 'supresion',
      documento: '1012345678',
      nombre: 'Laura Gómez',
      correo: 'laura@ejemplo.co',
      autorizacion_datos: true,
      asunto: 'Eliminar mis datos',
    });
  });
});

describe('soporte técnico', () => {
  it('la página pública muestra los canales y envía la solicitud', async () => {
    const llamadas = simularApi({
      'POST /publico/soporte': [{ datos: { id: 2, numero: 'SOP-2026-00002' }, mensaje: 'Recibimos su solicitud SOP-2026-00002.' }, 201],
    });
    montar(<SoportePublico />, '/soporte', '/soporte');
    const usuario = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'Soporte técnico' })).toBeInTheDocument();
    expect(screen.getByText('WhatsApp')).toBeInTheDocument();
    expect(screen.getByText(/llame al 123/)).toBeInTheDocument();

    await usuario.type(screen.getByLabelText(/Nombre completo/), 'Ana Ruiz');
    await usuario.type(screen.getByLabelText(/Correo electrónico/), 'ana@ejemplo.co');
    await usuario.selectOptions(screen.getByLabelText(/Tipo de solicitud/), 'falla');
    await usuario.type(screen.getByLabelText(/^Asunto/), 'No carga el informe');
    await usuario.type(screen.getByLabelText(/Cuéntenos qué pasa/), 'El PDF de la orden no descarga.');
    await usuario.click(screen.getByLabelText(/Autorizo el tratamiento de mis datos/));
    await usuario.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    expect(await screen.findByText('SOP-2026-00002')).toBeInTheDocument();
    expect(llamadas.find((l) => l.clave === 'POST /publico/soporte').cuerpo).toMatchObject({ categoria: 'falla', asunto: 'No carga el informe' });
  });

  it('el administrador ve la bandeja y responde una solicitud', async () => {
    guardarToken('token');
    const solicitud = {
      id: 7, numero: 'SOP-2026-00007', categoria: 'datos_personales', categoria_nombre: 'Datos personales', tipo_datos: 'supresion',
      tipo_datos_nombre: 'Eliminar mis datos', asunto: 'Eliminar mis datos', mensaje: 'Borren mi teléfono.', estado: 'abierta',
      nombre: 'Laura Gómez', correo: 'laura@ejemplo.co', documento: '1012345678', origen: 'web', vence_en: '2026-12-22', vencida: false,
      created_at: '2026-12-01T10:00:00-05:00',
    };
    const llamadas = simularApi({
      'GET /perfil': { datos: { id: 1, nombre: 'Admin', rol: { nombre: 'administrador', permisos: ['soporte.gestionar'] } } },
      'GET /soporte': { datos: [solicitud], metadatos: { pagina_actual: 1, ultima_pagina: 1, total: 1 }, resumen: { pendientes: 1, vencidas: 0, datos_personales: 1 } },
      'PATCH /soporte/7': { datos: { ...solicitud, estado: 'resuelta' }, mensaje: 'Solicitud SOP-2026-00007 actualizada. Se avisó a quien la hizo.' },
    });
    montar(<SolicitudesSoporte />, '/soporte/solicitudes', '/soporte/solicitudes');
    const usuario = userEvent.setup();

    await usuario.click(await screen.findByText('SOP-2026-00007'));
    expect(screen.getByText(/Verifique que quien escribe es el titular/)).toBeInTheDocument();
    const modal = screen.getByRole('dialog');
    await usuario.selectOptions(within(modal).getByLabelText('Estado'), 'resuelta');
    await usuario.type(within(modal).getByLabelText(/Respuesta para quien escribió/), 'Eliminamos su teléfono.');
    await usuario.click(screen.getByRole('button', { name: 'Guardar y avisar' }));

    expect(await screen.findByText(/Se avisó a quien la hizo/)).toBeInTheDocument();
    expect(llamadas.find((l) => l.clave === 'PATCH /soporte/7').cuerpo).toEqual({ estado: 'resuelta', respuesta: 'Eliminamos su teléfono.' });
  });
});

describe('aceptación de términos y datos', () => {
  it('la primera vez pide aceptar y guarda la aceptación', async () => {
    guardarToken('token');
    let pendientes = true;
    const llamadas = simularApi({
      'GET /perfil': () => ({ datos: { id: 3, nombre: 'Lucía', politicas_pendientes: pendientes, rol: { nombre: 'cliente', permisos: [] } } }),
      'POST /perfil/politicas': () => {
        pendientes = false;
        return { datos: { id: 3, politicas_pendientes: false } };
      },
    });
    montar(<AceptarPoliticas />, '/inicio', '/inicio');
    const usuario = userEvent.setup();

    expect(await screen.findByText('Antes de continuar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aceptar y continuar' })).toBeDisabled();
    await usuario.click(screen.getByLabelText(/Acepto los Términos y condiciones/));
    await usuario.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));

    await screen.findByText('Otra página').catch(() => {});
    expect(llamadas.some((l) => l.clave === 'POST /perfil/politicas')).toBe(true);
    expect(screen.queryByText('Antes de continuar')).not.toBeInTheDocument();
  });
});

/** Como la ruta privada: la página se muestra cuando ya cargó el usuario. */
function ConUsuario({ children }) {
  const { usuario } = useAutenticacion();
  return usuario ? children : null;
}

describe('Mi perfil', () => {
  it('guarda el correo de respaldo y ya no tiene el modo demostración', async () => {
    guardarToken('token');
    let respaldo = null;
    const llamadas = simularApi({
      'GET /perfil': () => ({ datos: { id: 3, nombre: 'Lucía Pardo', correo: 'lucia@sigma.co', telefono: '3001112233', correo_respaldo: respaldo, rol: { nombre: 'cliente', permisos: [] } } }),
      'PATCH /perfil': () => {
        respaldo = 'lucia.casa@gmail.com';
        return { datos: { id: 3, correo_respaldo: respaldo } };
      },
    });
    montar(
      <ConUsuario>
        <Perfil />
      </ConUsuario>,
      '/perfil',
      '/perfil',
    );
    const usuario = userEvent.setup();

    const campo = await screen.findByLabelText('Correo de respaldo');
    expect(screen.queryByText('Modo demostración')).not.toBeInTheDocument();
    await usuario.type(campo, 'lucia.casa@gmail.com');
    await usuario.click(within(campo.closest('form')).getByRole('button', { name: /Guardar/ }));

    expect(await screen.findByText('Correo de respaldo guardado.')).toBeInTheDocument();
    expect(llamadas.find((l) => l.clave === 'PATCH /perfil').cuerpo).toEqual({ correo_respaldo: 'lucia.casa@gmail.com' });
  });
});
