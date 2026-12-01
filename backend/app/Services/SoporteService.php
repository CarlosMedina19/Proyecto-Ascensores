<?php

namespace App\Services;

use App\Models\SolicitudSoporte;
use App\Models\Usuario;
use App\Notifications\SolicitudSoporteNotification;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Throwable;

/**
 * Soporte técnico, PQR y solicitudes de datos personales (Habeas Data).
 * Cada solicitud recibe un número de seguimiento (SOP-2026-00001) y, según su tipo, una fecha límite de
 * respuesta en días hábiles (lunes a viernes sin festivos de Colombia).
 */
class SoporteService
{
    public function __construct(
        private readonly NotificacionService $notificaciones,
        private readonly CalendarioHabilService $calendario,
    ) {}

    public function crear(array $datos, ?Usuario $usuario, string $origen): SolicitudSoporte
    {
        $solicitud = DB::transaction(function () use ($datos, $usuario, $origen) {
            $dias = SolicitudSoporte::diasHabilesPara($datos['categoria'], $datos['tipo_datos'] ?? null);

            return SolicitudSoporte::create([
                'numero' => $this->siguienteNumero(),
                'usuario_id' => $usuario?->id,
                'nombre' => $datos['nombre'] ?? $usuario?->nombre,
                'correo' => $datos['correo'] ?? $usuario?->correo,
                'telefono' => $datos['telefono'] ?? $usuario?->telefono,
                'documento' => $datos['documento'] ?? null,
                'categoria' => $datos['categoria'],
                'tipo_datos' => $datos['categoria'] === 'datos_personales' ? ($datos['tipo_datos'] ?? null) : null,
                'asunto' => $datos['asunto'],
                'mensaje' => $datos['mensaje'],
                'estado' => 'abierta',
                'vence_en' => $dias ? $this->sumarDiasHabiles(CarbonImmutable::now(), $dias)->toDateString() : null,
                'origen' => $origen,
                // Sin sesión se exige la casilla de autorización; con sesión el usuario ya aceptó la política.
                'autorizacion_datos_en' => now(),
            ]);
        });

        $this->notificaciones->enviar(
            $this->gestores(),
            new SolicitudSoporteNotification($solicitud, 'nueva'),
            'soporte_nueva',
            'solicitud_soporte',
            $solicitud->id,
        );

        return $solicitud;
    }

    public function responder(SolicitudSoporte $solicitud, array $datos, Usuario $gestor): SolicitudSoporte
    {
        $solicitud->update([
            'estado' => $datos['estado'],
            'respuesta' => $datos['respuesta'] ?? $solicitud->respuesta,
            'respondida_por' => $gestor->id,
            'respondida_en' => now(),
        ]);

        $aviso = new SolicitudSoporteNotification($solicitud, 'respondida');
        if ($solicitud->usuario?->activo) {
            $this->notificaciones->enviar(
                [$solicitud->usuario],
                $aviso,
                'soporte_'.$solicitud->estado.'_'.now()->format('YmdHis'),
                'solicitud_soporte',
                $solicitud->id,
            );
        } elseif ($solicitud->correo) {
            // Quien escribió sin cuenta recibe la respuesta por correo, después de responder al administrador.
            $correo = $solicitud->correo;
            dispatch(function () use ($correo, $aviso) {
                try {
                    Notification::route('mail', $correo)->notify($aviso->porCanal('mail'));
                } catch (Throwable $e) {
                    Log::warning('Soporte: no se pudo enviar la respuesta por correo', ['error' => $e->getMessage()]);
                }
            })->afterResponse();
        }

        return $solicitud->refresh();
    }

    /** Quienes atienden el soporte: los usuarios activos con el permiso «soporte.gestionar». */
    public function gestores()
    {
        return Usuario::query()
            ->where('activo', true)
            ->whereHas('rol.permisos', fn ($p) => $p->where('nombre', 'soporte.gestionar'))
            ->get();
    }

    /** Días hábiles para plazos legales: sin sábados, domingos ni festivos. */
    public function sumarDiasHabiles(CarbonImmutable $desde, int $dias): CarbonImmutable
    {
        $fecha = $desde->startOfDay();
        while ($dias > 0) {
            $fecha = $fecha->addDay();
            if (! $fecha->isWeekend() && ! $this->calendario->esFestivo($fecha)) {
                $dias--;
            }
        }

        return $fecha;
    }

    private function siguienteNumero(): string
    {
        $anio = now()->year;
        if (DB::getDriverName() === 'pgsql') {
            DB::select('SELECT pg_advisory_xact_lock(?)', [crc32("soporte-{$anio}")]);
        }
        $ultimo = SolicitudSoporte::where('numero', 'like', "SOP-{$anio}-%")->orderByDesc('numero')->value('numero');

        return sprintf('SOP-%d-%05d', $anio, $ultimo ? ((int) substr($ultimo, -5)) + 1 : 1);
    }
}
