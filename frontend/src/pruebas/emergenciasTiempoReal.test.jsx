import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProveedorNotificaciones } from '../contexto/NotificacionesContexto';
import CampanaNotificaciones from '../componentes/CampanaNotificaciones';

// El WebSocket se simula: se guarda el manejador que la campana registra en su canal.
const canales = {};
vi.mock('../api/tiempoReal', () => ({
  tiempoRealDisponible: () => true,
  escuchar: (canal, eventos) => {
    canales[canal] = eventos;
    return () => delete canales[canal];
  },
}));
vi.mock('../contexto/AutenticacionContexto', () => ({ useAutenticacion: () => ({ usuario: { id: 5 } }) }));
const listar = vi.fn();
vi.mock('../api/servicios', () => ({
  notificaciones: { listar: (...a) => listar(...a), marcarLeida: vi.fn(() => Promise.resolve()), marcarTodas: vi.fn(() => Promise.resolve()) },
}));

const EMERGENCIA = {
  titulo: 'Personas atrapadas en ASC-225',
  mensaje: 'Personas atrapadas (Torre A). Tiempo objetivo de llegada: 30 minutos.',
  tipo: 'EmergenciaNotification',
  enlace: '/emergencias/51',
  urgente: true,
};

function montar() {
  render(
    <MemoryRouter initialEntries={['/inicio']}>
      <ProveedorNotificaciones>
        <Routes>
          <Route path="/inicio" element={<CampanaNotificaciones />} />
          <Route path="/emergencias/:id" element={<p>Seguimiento de la emergencia</p>} />
        </Routes>
      </ProveedorNotificaciones>
    </MemoryRouter>,
  );
}

describe('emergencias en tiempo real', () => {
  beforeEach(() => listar.mockResolvedValue({ datos: [], no_leidas: 0 }));
  afterEach(() => vi.clearAllMocks());

  it('al llegar una emergencia por WebSocket la muestra al instante con «Ver» y recarga la campana', async () => {
    montar();
    await act(async () => {});
    expect(canales['usuarios.5']).toBeDefined();
    const consultasAntes = listar.mock.calls.length;
    const anunciadas = [];
    const alAviso = (e) => anunciadas.push(e.detail);
    window.addEventListener('sigma:notificacion', alAviso);

    listar.mockResolvedValue({ datos: [{ id: 'n1', ...EMERGENCIA, leida: false, created_at: '2026-11-30T20:30:09-05:00' }], no_leidas: 1 });
    await act(async () => canales['usuarios.5']['notificacion.recibida'](EMERGENCIA));
    window.removeEventListener('sigma:notificacion', alAviso);

    expect(screen.getByText(/Personas atrapadas en ASC-225\. Personas atrapadas \(Torre A\)/)).toBeInTheDocument();
    expect(listar.mock.calls.length).toBeGreaterThan(consultasAntes);
    expect(await screen.findByLabelText('Notificaciones: 1 sin leer')).toBeInTheDocument();
    expect(anunciadas).toEqual([EMERGENCIA]);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Ver' }));
    expect(screen.getByText('Seguimiento de la emergencia')).toBeInTheDocument();
  });

  it('los demás avisos solo actualizan la campana, sin alerta', async () => {
    montar();
    await act(async () => {});
    await act(async () => canales['usuarios.5']['notificacion.recibida']({ titulo: 'Mantenimiento programado', mensaje: 'ASC-101 el lunes.', tipo: 'MantenimientoNotification' }));

    expect(screen.queryByText(/Mantenimiento programado/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver' })).not.toBeInTheDocument();
  });
});
