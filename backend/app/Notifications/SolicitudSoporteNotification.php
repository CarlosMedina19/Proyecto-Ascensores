<?php

namespace App\Notifications;

use App\Models\SolicitudSoporte;

/** Aviso al administrador de una solicitud de soporte nueva y a quien la hizo cuando se responde. */
class SolicitudSoporteNotification extends NotificacionSigma
{
    public function __construct(public SolicitudSoporte $solicitud, public string $evento = 'nueva') {}

    public function titulo(): string
    {
        $s = $this->solicitud;

        return match ($this->evento) {
            'respondida' => "Solicitud {$s->numero}: ".mb_strtolower(SolicitudSoporte::ESTADOS[$s->estado] ?? $s->estado),
            default => ($s->categoria === 'datos_personales' ? 'Solicitud de datos personales ' : 'Nueva solicitud de soporte ').$s->numero,
        };
    }

    public function mensaje(): string
    {
        $s = $this->solicitud;
        if ($this->evento === 'respondida') {
            return trim("«{$s->asunto}». ".($s->respuesta ?? 'El equipo de SIGMA actualizó su solicitud.'));
        }
        $tipo = SolicitudSoporte::CATEGORIAS[$s->categoria] ?? $s->categoria;
        if ($s->tipo_datos) {
            $tipo .= ' · '.(SolicitudSoporte::TIPOS_DATOS[$s->tipo_datos] ?? $s->tipo_datos);
        }
        $plazo = $s->vence_en ? ' Responder antes del '.$s->vence_en->format('d/m/Y').'.' : '';

        return "{$tipo}: «{$s->asunto}», de {$s->nombre}.{$plazo}";
    }

    public function enlace(): ?string
    {
        return '/soporte/solicitudes';
    }
}
